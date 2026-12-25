import { NextResponse } from "next/server";

type PayerRule = {
name: string;
requiredFocus: string[];
denialTriggers: string[];
recommendation: string;
strictness: number;
};

const PAYER_RULES: Record<string, PayerRule> = {
aetna: {
name: "Aetna",
requiredFocus: [
"diagnosis support",
"procedure clarity",
"medical necessity",
"treatment plan",
],
denialTriggers: [
"missing diagnosis support",
"missing procedure clarity",
"missing medical necessity",
],
recommendation:
"Ensure diagnosis-to-service linkage is explicit and strengthen medical necessity language before submission to Aetna.",
strictness: 1.15,
},
unitedhealthcare: {
name: "UnitedHealthcare",
requiredFocus: [
"patient identification",
"insurance details",
"claim number",
"date of service",
"medical necessity",
],
denialTriggers: [
"missing patient identification",
"missing insurance details",
"missing claim number",
"missing date of service",
],
recommendation:
"UnitedHealthcare submissions should include complete member and claim identifiers, along with clear medical necessity support.",
strictness: 1.18,
},
medicare: {
name: "Medicare",
requiredFocus: [
"medical necessity",
"objective support",
"assessment",
"plan",
"procedure clarity",
],
denialTriggers: [
"missing medical necessity",
"missing objective support",
"missing assessment",
"missing plan",
],
recommendation:
"For Medicare, document objective findings, assessment, plan, and a strong medical necessity rationale that supports the billed service.",
strictness: 1.25,
},
cigna: {
name: "Cigna",
requiredFocus: [
"diagnosis support",
"plan",
"procedure clarity",
"insurance details",
],
denialTriggers: [
"missing diagnosis support",
"missing plan",
"missing procedure clarity",
],
recommendation:
"For Cigna, make sure the diagnosis supports the service and the plan/follow-up section is clearly documented.",
strictness: 1.1,
},
bcbs: {
name: "Blue Cross Blue Shield",
requiredFocus: [
"diagnosis support",
"procedure clarity",
"medical necessity",
"objective support",
],
denialTriggers: [
"missing diagnosis support",
"missing medical necessity",
"missing objective support",
],
recommendation:
"For BCBS, strengthen objective support and make sure the documentation supports the billed procedure and diagnosis relationship.",
strictness: 1.12,
},
generic: {
name: "Generic Commercial Payer",
requiredFocus: [
"patient identification",
"diagnosis support",
"procedure clarity",
"medical necessity",
"plan",
],
denialTriggers: [
"missing diagnosis support",
"missing procedure clarity",
"missing medical necessity",
],
recommendation:
"Improve all core documentation elements before submission, especially diagnosis, service clarity, and medical necessity.",
strictness: 1.0,
},
};

function normalizePayer(input: string) {
const payer = input.toLowerCase().trim();

if (payer.includes("aetna")) return "aetna";
if (payer.includes("united") || payer.includes("uhc")) return "unitedhealthcare";
if (payer.includes("medicare")) return "medicare";
if (payer.includes("cigna")) return "cigna";
if (
payer.includes("blue cross") ||
payer.includes("blue shield") ||
payer.includes("bcbs")
) {
return "bcbs";
}

return "generic";
}

function hasAny(text: string, patterns: string[]) {
const lower = text.toLowerCase();
return patterns.some((p) => lower.includes(p.toLowerCase()));
}

function estimateRevenueRisk(level: string, strictness: number) {
if (level === "HIGH") {
if (strictness >= 1.2) return "$350 - $1,000";
return "$250 - $900";
}
if (level === "MODERATE") {
if (strictness >= 1.2) return "$150 - $500";
return "$100 - $400";
}
if (strictness >= 1.2) return "$25 - $150";
return "$0 - $120";
}

function clamp(num: number, min: number, max: number) {
return Math.max(min, Math.min(max, num));
}

export async function POST(req: Request) {
try {
const body = await req.json();

const patientName = String(body?.patientName || "").trim();
const insurance = String(body?.insurance || "").trim();
const claimNumber = String(body?.claimNumber || "").trim();
const date = String(body?.date || "").trim();
const claimText = String(body?.claimText || "").trim();

if (!claimText) {
return NextResponse.json({
explanation: `
Payer:
Unknown

Payer-specific focus:
- No payer data available

Risk level:
HIGH

Approval probability:
10%

Denial probability:
90%

Claim completeness:
0%

Confidence score:
98%

Estimated revenue risk:
$300 - $900

Decision:
HOLD — Do not submit yet

Executive summary:
No claim text was provided, so the system cannot validate payer-specific requirements, medical necessity, diagnosis support, or documentation completeness.

Critical blockers:
- No clinical documentation pasted
- Unable to determine diagnosis
- Unable to determine procedure / service
- Unable to assess payer-specific submission readiness

Present items:
- None

Missing or unclear items:
- Clinical note
- Diagnosis
- Procedure / service
- Medical necessity support
- Payer-specific support

What to fix before submission:
- Paste the full clinical documentation
- Include payer details
- Include diagnosis and service support
- Include assessment, plan, and medical necessity

Recommendation:
Do not submit. Complete the documentation first.
`.trim(),
});
}

const payerKey = normalizePayer(insurance || claimText);
const payerRule = PAYER_RULES[payerKey];

const hasPatient = !!patientName || hasAny(claimText, ["patient name", "dob"]);
const hasInsurance = !!insurance || hasAny(claimText, [
"insurance",
"payer",
"insurance id",
"group number",
"member id",
]);
const hasClaimNumber = !!claimNumber || hasAny(claimText, ["claim number"]);
const hasDate = !!date || hasAny(claimText, ["date of service", "dos", "service date"]);

const hasDiagnosis = hasAny(claimText, [
"diagnosis",
"icd-10",
"assessment",
"primary diagnosis",
"secondary diagnosis",
"e11",
"i10",
"m54",
"j18",
]);

const hasProcedure = hasAny(claimText, [
"procedure",
"cpt",
"99213",
"99214",
"83036",
"service provided",
"office visit",
"follow-up visit",
"hemoglobin a1c",
]);

const hasMedicalNecessity = hasAny(claimText, [
"medical necessity",
"medically necessary",
"clinically indicated",
"requires ongoing monitoring",
"justified",
"due to",
"because of",
]);

const hasAssessment = hasAny(claimText, [
"assessment",
"impression",
"medical decision making",
"mdm",
]);

const hasPlan = hasAny(claimText, [
"plan",
"treatment plan",
"follow up",
"follow-up",
"return in",
"recommend",
"prescribed",
"continue",
]);

const hasObjectiveSupport = hasAny(claimText, [
"vitals",
"blood pressure",
"heart rate",
"glucose",
"a1c",
"exam",
"physical examination",
"review of systems",
"ros",
"objective",
"lab",
]);

const presentItems: string[] = [];
const missingItems: string[] = [];
const blockers: string[] = [];
const fixItems: string[] = [];

const checks = [
{
ok: hasPatient,
present: "Patient identification documented",
missing: "Missing patient identification",
blocker: "Missing patient identification",
fix: "Add patient identifying information",
score: 10,
},
{
ok: hasInsurance,
present: "Insurance / payer details documented",
missing: "Missing insurance / payer details",
blocker: "Missing insurance details",
fix: "Add payer name, member ID, and insurance information",
score: 12,
},
{
ok: hasClaimNumber,
present: "Claim number documented",
missing: "Missing claim number",
blocker: "Missing claim number",
fix: "Add or generate a claim number",
score: 10,
},
{
ok: hasDate,
present: "Date of service documented",
missing: "Missing date of service",
blocker: "Missing date of service",
fix: "Add the date of service",
score: 10,
},
{
ok: hasDiagnosis,
present: "Diagnosis support documented",
missing: "Diagnosis not clearly supported",
blocker: "Missing diagnosis support",
fix: "Document the diagnosis clearly and support it with ICD-10 detail if possible",
score: 14,
},
{
ok: hasProcedure,
present: "Procedure / service documented",
missing: "Procedure / service not clearly documented",
blocker: "Missing procedure clarity",
fix: "Document the exact service or CPT performed",
score: 12,
},
{
ok: hasAssessment,
present: "Assessment section present",
missing: "Assessment section missing or weak",
blocker: "Missing assessment",
fix: "Add a clear assessment section",
score: 8,
},
{
ok: hasPlan,
present: "Plan / follow-up documented",
missing: "Plan / follow-up missing or weak",
blocker: "Missing plan",
fix: "Add treatment plan and follow-up details",
score: 8,
},
{
ok: hasMedicalNecessity,
present: "Medical necessity support present",
missing: "Medical necessity not clearly supported",
blocker: "Missing medical necessity",
fix: "Strengthen the medical necessity explanation",
score: 10,
},
{
ok: hasObjectiveSupport,
present: "Objective support documented",
missing: "Objective findings / labs / exam support weak",
blocker: "Missing objective support",
fix: "Add exam, vitals, labs, or other objective support",
score: 6,
},
];

let scoreEarned = 0;
let totalScore = 0;

checks.forEach((c) => {
totalScore += c.score;
if (c.ok) {
presentItems.push(c.present);
scoreEarned += c.score;
} else {
missingItems.push(c.missing);
fixItems.push(c.fix);
}
});

const focusMap: Record<string, boolean> = {
"patient identification": hasPatient,
"insurance details": hasInsurance,
"claim number": hasClaimNumber,
"date of service": hasDate,
"diagnosis support": hasDiagnosis,
"procedure clarity": hasProcedure,
assessment: hasAssessment,
plan: hasPlan,
"medical necessity": hasMedicalNecessity,
"objective support": hasObjectiveSupport,
"treatment plan": hasPlan,
};

payerRule.requiredFocus.forEach((focus) => {
if (!focusMap[focus]) {
blockers.push(`${payerRule.name}: weak ${focus}`);
}
});

const completeness = Math.round((scoreEarned / totalScore) * 100);

const baseDenial = 100 - completeness;
let payerAdjustedDenial = Math.round(baseDenial * payerRule.strictness);
payerAdjustedDenial = clamp(payerAdjustedDenial, 10, 95);
let approvalProbability = clamp(100 - payerAdjustedDenial, 5, 90);
const confidence = clamp(84 + Math.round(payerRule.strictness * 6), 82, 96);

let riskLevel = "LOW";
let decision = "SUBMIT";
let executiveSummary =
`The claim appears reasonably complete for ${payerRule.name}, with most core documentation elements present.`;

if (blockers.length >= 4 || completeness < 55) {
riskLevel = "HIGH";
decision = "HOLD — Do not submit yet";
executiveSummary =
`The claim has multiple payer-specific weaknesses for ${payerRule.name}, making denial risk materially elevated.`;
} else if (blockers.length >= 2 || completeness < 80) {
riskLevel = "MODERATE";
decision = "REVIEW BEFORE SUBMISSION";
executiveSummary =
`The claim has some meaningful gaps for ${payerRule.name}. Documentation should be improved before submission.`;
}

if (riskLevel === "HIGH") {
approvalProbability = clamp(approvalProbability - 18, 5, 60);
} else if (riskLevel === "MODERATE") {
approvalProbability = clamp(approvalProbability - 8, 15, 75);
}

const denialProbability = 100 - approvalProbability;
const payerSpecificFocus = payerRule.requiredFocus.map((x) => `- ${x}`).join("\n");

return NextResponse.json({
explanation: `
Payer:
${payerRule.name}

Payer-specific focus:
${payerSpecificFocus}

Risk level:
${riskLevel}

Approval probability:
${approvalProbability}%

Denial probability:
${denialProbability}%

Claim completeness:
${completeness}%

Confidence score:
${confidence}%

Estimated revenue risk:
${estimateRevenueRisk(riskLevel, payerRule.strictness)}

Decision:
${decision}

Executive summary:
${executiveSummary}

Critical blockers:
${blockers.length ? blockers.map((x) => `- ${x}`).join("\n") : "- None"}

Present items:
${presentItems.length ? presentItems.map((x) => `- ${x}`).join("\n") : "- None"}

Missing or unclear items:
${missingItems.length ? missingItems.map((x) => `- ${x}`).join("\n") : "- None"}

What to fix before submission:
${fixItems.length ? fixItems.map((x) => `- ${x}`).join("\n") : "- No major fixes required"}

Recommendation:
${payerRule.recommendation}
`.trim(),
});
} catch (error) {
console.error("RISK ANALYZE ERROR:", error);

return NextResponse.json(
{
explanation: `
Payer:
Unknown

Payer-specific focus:
- Analysis unavailable

Risk level:
HIGH

Approval probability:
0%

Denial probability:
100%

Claim completeness:
0%

Confidence score:
100%

Estimated revenue risk:
$300 - $900

Decision:
HOLD — System error

Executive summary:
The scanner could not complete the payer-specific analysis because of a server-side error.

Critical blockers:
- Risk engine failure

Present items:
- None

Missing or unclear items:
- Full analysis unavailable

What to fix before submission:
- Retry the scan
- Check the API route
- Check server logs

Recommendation:
Do not submit until the payer-specific scanner completes successfully.
`.trim(),
},
{ status: 500 }
);
}
}
