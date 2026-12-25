import { NextResponse } from "next/server";
import OpenAI from "openai";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
function safeJsonParse(text: string): Record<string, unknown> {
  try {
    let cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBrace !== -1 && lastBrace !== -1) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }

    const parsed: unknown = JSON.parse(cleaned);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalize(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) return NextResponse.json({error:"Policy audit AI is not configured."},{status:503});
    const openai = new OpenAI({apiKey:process.env.OPENAI_API_KEY});
    const supabase = await createSupabaseServerClient();
    const body = await req.json();

    const payerName = String(body.payerName || "").trim();
    const planType = String(body.planType || "").trim();
    const cptCode = String(body.cptCode || "").trim();
    const serviceCategory = String(body.serviceCategory || "").trim();
    const diagnosis = String(body.diagnosis || "").trim();
    const patientNote = String(body.patientNote || "").trim();

    if (!payerName || !planType || !/^(?:\d{5}|[A-Z]\d{4})$/.test(cptCode) || !patientNote) {
      return NextResponse.json(
        { error: "Missing payerName, cptCode, or patientNote" },
        { status: 400 }
      );
    }

    const { data: allPolicies, error: policyError } = await supabase
      .from("payer_policies")
      .select("*")
      .eq("payer_name", payerName)
      .order("created_at", { ascending: false });

    if (policyError) {
      return NextResponse.json({ error: "Policy repository unavailable." }, { status: 500 });
    }

    // Missing plan or provenance is never treated as a match. Exact code
    // only; do not infer coverage from another plan or service category.
    const policies = ((allPolicies || []) as unknown[]).filter(isRecord).filter(p =>
      normalize(p.payer_name) === normalize(payerName) &&
      normalize(p.plan_type) === normalize(planType) &&
      normalize(p.cpt_code) === normalize(cptCode) &&
      normalize(p.service_category) === normalize(serviceCategory) &&
      p.is_active === true && typeof p.source_url === "string" &&
      p.source_url.startsWith("https://") &&
      typeof p.effective_from === "string" &&
      p.effective_from <= new Date().toISOString().slice(0,10) &&
      (!p.effective_to || (typeof p.effective_to === "string" && p.effective_to >= new Date().toISOString().slice(0,10)))
    );
    const policy = policies.length === 1 ? policies[0] : null;

    if (!policy) {
      return NextResponse.json({
        foundPolicy: false,
        submissionStatus: "NO POLICY FOUND",
        approvalProbability: null,
        denialProbability: null,
        riskLevel: "UNKNOWN",
        summary: `No matching payer policy was found in Supabase for ${payerName}, ${serviceCategory}, CPT ${cptCode}.`,
        checklist: [],
        missingItems: [
          `No payer policy found for ${payerName}, ${serviceCategory}, CPT ${cptCode}.`,
        ],
        criticalBlockers: [
          `No payer policy found for ${payerName}, ${serviceCategory}, CPT ${cptCode}.`,
        ],
        recommendedFixes: [
          "Add payer policy rules and checklist requirements in Supabase.",
        ],
        priorAuthorization: {
          found: false,
          authorizationNumber: "",
          payerMatch: "Not confirmed",
          cptMatch: "Not confirmed",
          validDates: "Not confirmed",
          unitsApproved: "Not confirmed",
          status: "Not confirmed",
          notes: "No policy found to validate prior authorization.",
        },
        submissionReadiness: {
          score: 0,
          status: "BLOCKED",
          summary: "No Supabase payer policy was found.",
        },
        revenueImpact: {
          estimatedAllowedAmount: 0,
          revenueAtRisk: 0,
          recoverableRevenue: 0,
          source: "No real fee schedule found",
          note: "Add a real allowed amount in Supabase payer_fee_schedule.",
        },
        medicalNecessityPackage: {
          preAuthorizationLetter: "",
          providerAddendum: "",
          appealMedicalNecessityLetter: "",
        },
        generatedClaim: null,
      });
    }

    const prompt = `
You are MAJ Healthcare OS, a strict payer-policy medical claim and prior authorization compliance engine.

Use the Supabase payer policy as the source of truth.

STRICT RULES:
- Do not invent clinical facts.
- Do not assume missing documentation exists.
- If a requirement is not clearly documented, mark it missing or unclear.
- If critical items are missing, submission must be BLOCKED.
- Generate claims only from facts in the documentation.
- Generate medical necessity support only when clinically supported.
- Do not invent revenue numbers.
- Do not estimate revenue or payment or predict payer approval.
- Return valid JSON only.

PAYER:
${payerName}

PLAN TYPE:
${planType}

SERVICE CATEGORY:
${serviceCategory}

CPT CODE:
${cptCode}

DIAGNOSIS / ICD-10:
${diagnosis || "Not documented"}

MATCHED SUPABASE PAYER POLICY:
${JSON.stringify(policy, null, 2)}

FEE SCHEDULE: unavailable. Do not estimate.

PATIENT DOCUMENTATION:
${patientNote}

PRIOR AUTHORIZATION VALIDATION:
If prior authorization is mentioned, verify:
- PA number present
- CPT matches requested CPT ${cptCode}
- payer matches entered payer
- valid dates are present
- units approved are present
- status is approved/authorized

LABORATORY-SPECIFIC RULES IF SERVICE CATEGORY IS LABORATORY:
- Verify diagnosis or ICD-10 is documented.
- Verify the lab test has a patient-specific clinical indication.
- Verify the note explains why the lab is needed now.
- Verify the result will affect diagnosis, treatment, monitoring, medication management, or patient management.
- Flag routine screening only when no medical necessity is documented.
- Flag repeat testing if no interval reason, prior abnormal result, treatment monitoring, or disease monitoring is documented.
- Flag broad panels if individual medical necessity is unclear.
- Flag vitamin D, genetic testing, tumor markers, and infectious PCR testing as high risk unless specific indication is documented.

Return JSON exactly in this structure:
{
  "foundPolicy": true,
  "payerName": "",
  "planType": "",
  "cptCode": "",
  "serviceCategory": "",
  "serviceName": "",
  "riskLevel": "LOW | MODERATE | HIGH",
  "submissionStatus": "READY TO SUBMIT | CONDITIONAL | BLOCKED",
  "approvalProbability": 0,
  "denialProbability": 0,
  "summary": "",
  "planTypeWarning": "",
  "humanReviewDisclaimer": "",
  "checklist": [
    {
      "requirement": "",
      "severity": "critical | moderate | low",
      "status": "met | missing | unclear",
      "evidenceFound": "",
      "recommendation": "",
      "sourceName": "",
      "sourceUrl": "",
      "lastVerified": "",
      "sourceNote": "",
      "evidenceNeeded": ""
    }
  ],
  "missingItems": [],
  "criticalBlockers": [],
  "recommendedFixes": [],
  "priorAuthorization": {
    "found": false,
    "authorizationNumber": "",
    "status": "",
    "payerMatch": "",
    "cptMatch": "",
    "validDates": "",
    "unitsApproved": "",
    "notes": ""
  },
  "medicalNecessityPackage": {
    "preAuthorizationLetter": "",
    "providerAddendum": "",
    "appealMedicalNecessityLetter": ""
  },
  "generatedClaim": {
    "patientInfo": {
      "name": "",
      "dob": "",
      "memberId": "",
      "mrn": ""
    },
    "providerInfo": {
      "providerName": "",
      "facility": "",
      "npi": "",
      "taxId": ""
    },
    "cptCodes": "",
    "icdCodes": "",
    "medicalNecessity": "",
    "assessment": "",
    "plan": "",
    "submissionNote": "",
    "providerSignatureBlock": {
      "providerName": "",
      "npi": "",
      "signature": "",
      "date": ""
    }
  }
}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a strict payer-policy medical claim compliance auditor. Return valid JSON only.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.1,
      response_format: { type: "json_object" },
    });

    const resultText = completion.choices[0].message.content || "{}";
    const result = safeJsonParse(resultText);

    const checklist = Array.isArray(result.checklist) ? (result.checklist as unknown[]).filter(isRecord).map(x => ({...x, status: typeof x.status === "string" ? x.status : "unclear", severity: typeof x.severity === "string" ? x.severity : "critical", sourceUrl: policy.source_url, sourceName: policy.policy_name || policy.name || "Matched policy", lastVerified: "", sourceNote: "AI-generated assessment; reviewer must match each item against the actual policy."})) : [];
    const totalItems = checklist.length;

    const metItems = checklist.filter(
      item => String(item.status || "").toLowerCase() === "met"
    ).length;

    let checklistScore =
      totalItems > 0 ? Math.round((metItems / totalItems) * 100) : 0;

    const hasCriticalBlockers =
      Array.isArray(result.criticalBlockers) && result.criticalBlockers.length > 0;

    const hasMissingCriticalChecklistItem = checklist.some(
      item =>
        String(item.severity || "").toLowerCase() === "critical" &&
        ["missing", "unclear"].includes(String(item.status || "").toLowerCase())
    );

    if (hasCriticalBlockers || hasMissingCriticalChecklistItem) {
      checklistScore = Math.min(checklistScore, 59);
    }



    let riskLevel = "HIGH";
    let submissionStatus = "BLOCKED";

    if (checklistScore >= 85) {
      riskLevel = "LOW";
      submissionStatus = "HUMAN REVIEW REQUIRED";
    } else if (checklistScore >= 60) {
      riskLevel = "MODERATE";
      submissionStatus = "HUMAN REVIEW REQUIRED";
    }

    const revenueImpact = {
      estimatedAllowedAmount: 0, revenueAtRisk: 0, recoverableRevenue: 0,
      source: "Not verified", note: "Contract-specific allowed amount and recoverability not established.",
    };
    const submissionReadiness = {
      score: checklistScore,
      status:
        checklistScore >= 85
          ? "NEEDS REVIEW"
          : checklistScore >= 60
          ? "NEEDS REVIEW"
          : "BLOCKED",
      summary:
        checklistScore >= 85
          ? "AI checklist indicates documented items; human verification of the actual policy remains required."
          : checklistScore >= 60
          ? "Some documentation should be reviewed before submission."
          : "Critical documentation is missing. Submission should be held.",
    };

    const finalResult = {
      ...result,
      checklist,
      foundPolicy: true,
      payerName,
      planType,
      serviceCategory,
      cptCode,
      approvalProbability: null,
      denialProbability: null,
      riskLevel,
      submissionStatus,
      submissionReadiness,
      revenueImpact,
      policyMatched: {
        id: policy.id || null,
        sourceUrl: policy.source_url,
        policyName: policy.policy_name || policy.name || null,
        cptCode: policy.cpt_code || null,
        serviceCategory: policy.service_category || null,
      },
      medicalNecessityPackage: result.medicalNecessityPackage || {
        preAuthorizationLetter: "",
        providerAddendum: "",
        appealMedicalNecessityLetter: "",
      },
      planTypeWarning:
        result.planTypeWarning ||
        "Commercial, Medicare Advantage, Medicaid, PPO, HMO, and employer plans may differ. Verify member-specific benefits before submission.",
      humanReviewDisclaimer:
        "This is a pre-submission readiness tool, not a guarantee of payment, coverage, authorization, or claim approval. Final coding, billing, documentation, and submission decisions remain the responsibility of the provider, biller, or healthcare organization.",
    };

    return NextResponse.json(finalResult);
  } catch {


    return NextResponse.json(
      { error: "Policy audit failed" },
      { status: 500 }
    );
  }
}
