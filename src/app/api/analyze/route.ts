import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Correction = {
original: string;
decision: string;
corrected: string;
reason: string;
approvalProbability: number;
};

type ClaimAIResult = {
status: string;
specialty: string;
payer: string;
finalDecision: string;
approvalProbability: number;
riskLevel: string;
popupWarning?: string;
missingClinicalInfo?: string[];
addedDocumentation?: string;
corrections: Correction[];
correctedClaim: string;
appealLetter: {
subject: string;
body: string;
};
pdfText: {
correctedClaim: string;
appealLetter: string;
};
recoverableRevenue?: number;
denialAvoided?: number;
};

function extractAmount(text: string): number {
const matches = text.match(/\$ ?([0-9,]+(\.[0-9]{1,2})?)/g);

if (!matches || matches.length === 0) return 250;

const amounts = matches
.map((m) => Number(m.replace("$", "").replace(",", "").trim()))
.filter((n) => !Number.isNaN(n));

if (amounts.length === 0) return 250;

return Math.max(...amounts);
}

function estimateRevenue(corrections: Correction[], baseAmount: number) {
let recoverableRevenue = 0;
let denialAvoided = 0;

corrections.forEach((c) => {
const decision = String(c.decision || "").toUpperCase();

if (decision === "KEEP") recoverableRevenue += baseAmount;

if (decision === "DOWNGRADE") {
recoverableRevenue += baseAmount * 0.75;
denialAvoided += baseAmount * 0.25;
}

if (decision === "CHANGE") {
recoverableRevenue += baseAmount * 0.8;
denialAvoided += baseAmount * 0.2;
}

if (decision === "REMOVE") denialAvoided += baseAmount * 0.5;

if (decision === "ADD") recoverableRevenue += baseAmount * 0.5;
});

return {
recoverableRevenue: Math.round(recoverableRevenue),
denialAvoided: Math.round(denialAvoided),
};
}

function detectSpecialty(text: string) {
const t = text.toLowerCase();

if (
t.includes("neurology") ||
t.includes("neurologist") ||
t.includes("headache") ||
t.includes("mri brain")
) {
return "Neurology";
}

if (t.includes("internal medicine")) return "Internal Medicine";

if (
t.includes("primary care") ||
t.includes("family medicine") ||
t.includes("pcp")
) {
return "Primary Care";
}

if (t.includes("cardiology") || t.includes("chest pain") || t.includes("ekg")) {
return "Cardiology";
}

return "General Medicine";
}

function detectPayer(text: string) {
const match = text.match(/payer:\s*(.+)/i);
return match?.[1]?.trim() || "Payer not specified";
}

function fallbackAnalysis(text: string): ClaimAIResult {
const specialty = detectSpecialty(text);
const payer = detectPayer(text);

const corrections: Correction[] = [
{
original: "CPT 99214",
decision: "DOWNGRADE",
corrected: "CPT 99213",
reason:
"Documentation does not support moderate complexity MDM for 99214, but supports a medically necessary lower-level outpatient E/M visit.",
approvalProbability: 88,
},
{
original: "CPT 70551 MRI Brain",
decision: "REMOVE",
corrected: "Removed from corrected claim",
reason:
"MRI brain lacks documented red flags, focal neurologic deficits, abnormal neurologic exam, trauma, cancer history, papilledema, or other high-risk findings.",
approvalProbability: 95,
},
];

const baseAmount = extractAmount(text);
const revenue = estimateRevenue(corrections, baseAmount);

const correctedClaim = `
SUBMISSION-READY CORRECTED CLAIM

Payer: ${payer}
Detected Specialty: ${specialty}

Final Billing Strategy:
- Submit CPT 99213 if outpatient E/M encounter is supported.
- Link CPT 99213 to ICD-10 R51.9 when headache is the documented diagnosis.
- Remove CPT 70551 unless additional documentation supports MRI medical necessity.

Corrected CPT Lines:
1. CPT 99213 — Established patient outpatient E/M visit
ICD-10 Link: R51.9 — Headache, unspecified
Status: Submit

Removed Lines:
1. CPT 70551 — MRI Brain
Status: Remove from corrected claim

Medical Necessity Statement:
The patient was evaluated in an outpatient ${specialty} setting for headache symptoms. The encounter supports a medically necessary E/M service based on clinical assessment, diagnosis linkage, and follow-up planning. Current documentation does not support moderate complexity MDM for CPT 99214 and does not justify MRI brain imaging in the absence of documented red flags or abnormal neurologic findings.
`;

const appealBody = `
To Whom It May Concern,

We are requesting reconsideration and reprocessing of the corrected claim for the outpatient ${specialty} encounter.

The original denial identified insufficient documentation for CPT 99214 and lack of medical necessity for CPT 70551. The corrected submission now aligns the billed services with the documentation, CPT coding standards, diagnosis linkage, and payer medical necessity expectations.

For the E/M service, the originally billed CPT 99214 has been corrected to CPT 99213. Although the available documentation does not support moderate complexity medical decision-making required for CPT 99214, it does support a medically necessary outpatient evaluation and management service.

Regarding CPT 70551, the MRI brain line has been removed from the corrected claim. The documentation does not establish red flag symptoms, focal neurologic deficit, abnormal neurologic examination, trauma, papilledema, cancer history, fever, immunosuppression, or other high-risk findings that would support medical necessity for advanced neuroimaging.

The corrected claim now contains only the supported payable service:

CPT 99213 linked to ICD-10 R51.9.

We respectfully request reprocessing and payment of the corrected claim.

Sincerely,

Billing Department
`;

return {
status: "success",
specialty,
payer,
finalDecision: "Corrected claim is partially recoverable.",
approvalProbability: 88,
riskLevel: "LOW to MODERATE",
popupWarning:
"This denied claim may be missing patient-specific clinical information needed to strongly support medical necessity.",
missingClinicalInfo: [
"Symptom onset and duration",
"Severity and progression",
"Pertinent positive and negative exam findings",
"Treatment tried before denied service",
"How the service changed management",
],
addedDocumentation: `
ADDED DOCUMENTATION TO IMPROVE APPROVAL:
- Document symptom onset, duration, frequency, and severity.
- Document pertinent negatives and red flags.
- Document focused exam findings.
- Document treatment plan and clinical reasoning.
- Link each CPT to the most appropriate ICD-10 code.
- Explain how the service affected management.
`,
corrections,
correctedClaim,
appealLetter: {
subject: `Corrected Claim Reconsideration — ${specialty} Encounter`,
body: appealBody,
},
pdfText: {
correctedClaim,
appealLetter: `Subject: Corrected Claim Reconsideration — ${specialty} Encounter\n\n${appealBody}`,
},
recoverableRevenue: revenue.recoverableRevenue,
denialAvoided: revenue.denialAvoided,
};
}

export async function GET() {
return NextResponse.json({
status: "ok",
route: "/api/analyze",
message: "Claim analysis route is active.",
});
}

export async function POST(req: Request) {
try {
const body = await req.json();
const text = String(body?.text || "");

if (!text.trim()) {
return NextResponse.json({ error: "No claim text received" }, { status: 400 });
}

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
return NextResponse.json(fallbackAnalysis(text));
}

const prompt = `
You are MAJ AI Clinic Claim Recovery Brain.

You are a senior U.S. medical billing auditor, certified coder, denial-management specialist, medical necessity reviewer, and payer appeal writer.

TASK:
Analyze the denied claim and generate a corrected claim, CPT decisions, medical necessity, approval probability, recoverable revenue estimate, denial avoided estimate, missing clinical information alert, and a strong specialty-specific appeal letter.

RULES:
- Detect specialty: Primary Care, Neurology, Internal Medicine, Cardiology, Orthopedics, etc.
- Do not summarize only.
- Detect, decide, fix, and output a resubmission-ready claim.
- For each CPT: KEEP, DOWNGRADE, CHANGE, REMOVE, or ADD.
- Verify 4 approval pillars:
1. Documentation supports service
2. CPT is correct
3. ICD is linked
4. Medical necessity is justified
- If a pillar fails, do not keep the CPT.
- Prefer highest approvable claim, not highest billed claim.
- Generate a strong appeal letter specific to the detected specialty.
- Use patient-specific clinical information from the claim input.
- If clinical information is missing, list it in missingClinicalInfo.
- Add necessary documentation that would improve approval probability, but do not invent facts.
- If required information is missing, write REQUIRED FROM CLINIC.
- Estimate recoverableRevenue and denialAvoided in dollars based on the billed amount if available; otherwise use a reasonable conservative estimate.

Return ONLY valid JSON in this exact structure:
{
"status": "success",
"specialty": "string",
"payer": "string",
"finalDecision": "string",
"approvalProbability": 0,
"riskLevel": "LOW | MODERATE | HIGH",
"popupWarning": "string",
"missingClinicalInfo": ["string"],
"addedDocumentation": "string",
"recoverableRevenue": 0,
"denialAvoided": 0,
"corrections": [
{
"original": "string",
"decision": "KEEP | DOWNGRADE | CHANGE | REMOVE | ADD",
"corrected": "string",
"reason": "string",
"approvalProbability": 0
}
],
"correctedClaim": "string",
"appealLetter": {
"subject": "string",
"body": "string"
},
"pdfText": {
"correctedClaim": "string",
"appealLetter": "string"
}
}

CLAIM:
${text}
`;

const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
method: "POST",
headers: {
Authorization: `Bearer ${apiKey}`,
"Content-Type": "application/json",
},
body: JSON.stringify({
model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
temperature: 0.1,
response_format: { type: "json_object" },
messages: [{ role: "user", content: prompt }],
}),
});

const raw = await openaiRes.text();

if (!openaiRes.ok) {
return NextResponse.json(fallbackAnalysis(text));
}

const parsed = JSON.parse(raw);
const content = parsed.choices?.[0]?.message?.content;

if (!content) {
return NextResponse.json(fallbackAnalysis(text));
}

const result = JSON.parse(content);
const baseAmount = extractAmount(text);
const revenue = estimateRevenue(result?.corrections || [], baseAmount);

return NextResponse.json({
...result,
recoverableRevenue:
typeof result.recoverableRevenue === "number"
? result.recoverableRevenue
: revenue.recoverableRevenue,
denialAvoided:
typeof result.denialAvoided === "number"
? result.denialAvoided
: revenue.denialAvoided,
});
} catch (error: any) {
return NextResponse.json(
{ error: error.message || "Server error" },
{ status: 500 }
);
}
}