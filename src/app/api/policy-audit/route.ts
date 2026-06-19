import { NextResponse } from "next/server";
import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

function safeJsonParse(text: string) {
  try {
    let cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");

    if (firstBrace !== -1 && lastBrace !== -1) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }

    return JSON.parse(cleaned);
  } catch {
    return {};
  }
}

function normalize(value: string) {
  return String(value || "").trim().toLowerCase();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const payerName = String(body.payerName || "").trim();
    const planType = String(body.planType || "").trim();
    const cptCode = String(body.cptCode || "").trim();
    const serviceCategory = String(body.serviceCategory || "").trim();
    const diagnosis = String(body.diagnosis || "").trim();
    const patientNote = String(body.patientNote || "").trim();

    if (!payerName || !cptCode || !patientNote) {
      return NextResponse.json(
        { error: "Missing payerName, cptCode, or patientNote" },
        { status: 400 }
      );
    }

    const { data: allPolicies, error: policyError } = await supabase
      .from("payer_policies")
      .select("*")
      .ilike("payer_name", `%${payerName}%`)
      .order("created_at", { ascending: false });

    if (policyError) {
      return NextResponse.json({ error: policyError.message }, { status: 500 });
    }

    const policies = allPolicies || [];

    const exactCptPolicy = policies.find(
      (p: any) => normalize(p.cpt_code) === normalize(cptCode)
    );

    const wildcardCategoryPolicy = policies.find(
      (p: any) =>
        normalize(p.service_category) === normalize(serviceCategory) &&
        (p.cpt_code === "*" || !p.cpt_code)
    );

    const categoryPolicy = policies.find(
      (p: any) => normalize(p.service_category) === normalize(serviceCategory)
    );

    const policy = exactCptPolicy || wildcardCategoryPolicy || categoryPolicy;

    if (!policy) {
      return NextResponse.json({
        foundPolicy: false,
        submissionStatus: "NO POLICY FOUND",
        approvalProbability: 0,
        denialProbability: 100,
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

    const { data: feeRows } = await supabase
      .from("payer_fee_schedule")
      .select("*")
      .ilike("payer_name", `%${payerName}%`)
      .eq("cpt_code", cptCode)
      .eq("is_active", true)
      .limit(1);

    const feeSchedule = feeRows?.[0] || null;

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
- Revenue comes only from the Supabase fee schedule.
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

REAL FEE SCHEDULE FROM SUPABASE:
${JSON.stringify(feeSchedule, null, 2)}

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

    const checklist = Array.isArray(result.checklist) ? result.checklist : [];
    const totalItems = checklist.length;

    const metItems = checklist.filter(
      (item: any) => String(item.status || "").toLowerCase() === "met"
    ).length;

    let approvalProbability =
      totalItems > 0 ? Math.round((metItems / totalItems) * 100) : 0;

    const hasCriticalBlockers =
      Array.isArray(result.criticalBlockers) && result.criticalBlockers.length > 0;

    const hasMissingCriticalChecklistItem = checklist.some(
      (item: any) =>
        String(item.severity || "").toLowerCase() === "critical" &&
        ["missing", "unclear"].includes(String(item.status || "").toLowerCase())
    );

    if (hasCriticalBlockers || hasMissingCriticalChecklistItem) {
      approvalProbability = Math.min(approvalProbability, 59);
    }

    const denialProbability = 100 - approvalProbability;

    let riskLevel = "HIGH";
    let submissionStatus = "BLOCKED";

    if (approvalProbability >= 85) {
      riskLevel = "LOW";
      submissionStatus = "READY TO SUBMIT";
    } else if (approvalProbability >= 60) {
      riskLevel = "MODERATE";
      submissionStatus = "CONDITIONAL";
    }

    const allowedAmount = Number(feeSchedule?.allowed_amount || 0);

    const revenueImpact =
      allowedAmount > 0
        ? {
            estimatedAllowedAmount: allowedAmount,
            revenueAtRisk: submissionStatus === "BLOCKED" ? allowedAmount : 0,
            recoverableRevenue:
              submissionStatus === "BLOCKED"
                ? allowedAmount
                : Math.round(allowedAmount * (denialProbability / 100)),
            source: feeSchedule?.source_name || "Supabase payer_fee_schedule",
            note:
              feeSchedule?.source_note ||
              "Based on real allowed amount stored in Supabase.",
          }
        : {
            estimatedAllowedAmount: 0,
            revenueAtRisk: 0,
            recoverableRevenue: 0,
            source: "No real fee schedule found",
            note:
              "Add real allowed amount in Supabase payer_fee_schedule. App will not hallucinate reimbursement.",
          };

    const submissionReadiness = {
      score: approvalProbability,
      status:
        approvalProbability >= 85
          ? "READY"
          : approvalProbability >= 60
          ? "NEEDS REVIEW"
          : "BLOCKED",
      summary:
        approvalProbability >= 85
          ? "Documentation appears ready based on Supabase payer rules."
          : approvalProbability >= 60
          ? "Some documentation should be reviewed before submission."
          : "Critical documentation is missing. Submission should be held.",
    };

    const finalResult = {
      ...result,
      foundPolicy: true,
      payerName: result.payerName || payerName,
      planType: result.planType || planType,
      serviceCategory: result.serviceCategory || serviceCategory,
      cptCode: result.cptCode || cptCode,
      approvalProbability,
      denialProbability,
      riskLevel,
      submissionStatus,
      submissionReadiness,
      revenueImpact,
      policyMatched: {
        id: policy.id || null,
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
        "Aetna Commercial, Medicare Advantage, Medicaid, PPO, HMO, and employer plans may differ. Verify member-specific benefits before submission.",
      humanReviewDisclaimer:
        result.humanReviewDisclaimer ||
        "This is a pre-submission readiness tool, not a guarantee of payment, coverage, authorization, or claim approval. Final coding, billing, documentation, and submission decisions remain the responsibility of the provider, biller, or healthcare organization.",
    };

    await supabase.from("claim_policy_audits").insert({
      payer_name: payerName,
      plan_type: planType,
      service_category: serviceCategory,
      cpt_code: cptCode,
      diagnosis,
      patient_note: patientNote,
      approval_probability: finalResult.approvalProbability || 0,
      submission_status: finalResult.submissionStatus || "UNKNOWN",
      audit_result: finalResult,
    });

    return NextResponse.json(finalResult);
  } catch (error: any) {
    console.error("Policy audit error:", error);

    return NextResponse.json(
      { error: error.message || "Policy audit failed" },
      { status: 500 }
    );
  }
}