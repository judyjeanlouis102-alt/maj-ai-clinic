import OpenAI from "openai";
import { NextResponse } from "next/server";

const apiKey = process.env.OPENAI_API_KEY;
const openai = apiKey ? new OpenAI({ apiKey }) : null;

type BillingCode = {
type: string;
code: string;
description: string;
units?: number | string;
confidence?: number;
risk?: string;
};

type BillingSummaryShape = {
codes: BillingCode[];
notes: string;
};

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);

function toPlainText(value: unknown, indent = 0): string {
const pad = " ".repeat(indent);

if (value == null) return "";

if (typeof value === "string") return value.trim();

if (typeof value === "number" || typeof value === "boolean") {
return String(value);
}

if (Array.isArray(value)) {
return value
.map((item) => {
const rendered = toPlainText(item, indent + 1);
return rendered ? `${pad}- ${rendered}` : "";
})
.filter(Boolean)
.join("\n");
}

if (typeof value === "object") {
return Object.entries(value)
.map(([key, val]) => {
const title = key
.replace(/_/g, " ")
.replace(/\b\w/g, (c) => c.toUpperCase());

const rendered = toPlainText(val, indent + 1);
if (!rendered) return "";

if (typeof val === "object" && val !== null) {
return `${pad}${title}:\n${rendered}`;
}

return `${pad}${title}: ${rendered}`;
})
.filter(Boolean)
.join("\n\n");
}

return String(value);
}

function detectFallbackBilling(transcript: string): BillingSummaryShape {
const lower = transcript.toLowerCase();
const codes: BillingCode[] = [];

const hasBackPain =
lower.includes("back pain") ||
lower.includes("lumbar") ||
lower.includes("radicular") ||
lower.includes("sciatica");

const hasDiabetes =
lower.includes("diabetes") || lower.includes("a1c") || lower.includes("glucose");

const hasHypertension =
lower.includes("hypertension") || lower.includes("high blood pressure");

const establishedVisit =
lower.includes("established patient") ||
lower.includes("follow up") ||
lower.includes("follow-up");

const moderateComplexity =
lower.includes("mri") ||
lower.includes("failed physical therapy") ||
lower.includes("persistent pain") ||
lower.includes("radicular");

if (establishedVisit && moderateComplexity) {
codes.push({
type: "CPT",
code: "99214",
description: "Office or other outpatient visit, established patient, moderate complexity",
units: 1,
confidence: 0.9,
risk: "LOW",
});
} else if (establishedVisit) {
codes.push({
type: "CPT",
code: "99213",
description: "Office or other outpatient visit, established patient, low complexity",
units: 1,
confidence: 0.82,
risk: "LOW",
});
} else {
codes.push({
type: "CPT",
code: "99203",
description: "Office or other outpatient visit, new patient",
units: 1,
confidence: 0.68,
risk: "MED",
});
}

if (lower.includes("mri")) {
codes.push({
type: "CPT",
code: "72148",
description: "MRI lumbar spine without contrast",
units: 1,
confidence: 0.84,
risk: "MED",
});
}

if (hasBackPain) {
codes.push({
type: "ICD-10",
code: "M54.50",
description: "Low back pain, unspecified",
units: "",
confidence: 0.91,
risk: "LOW",
});
}

if (lower.includes("radicular") || lower.includes("shoots down") || lower.includes("leg pain")) {
codes.push({
type: "ICD-10",
code: "M54.16",
description: "Radiculopathy, lumbar region",
units: "",
confidence: 0.82,
risk: "MED",
});
}

if (hasDiabetes) {
codes.push({
type: "ICD-10",
code: "E11.9",
description: "Type 2 diabetes mellitus without complications",
units: "",
confidence: 0.9,
risk: "LOW",
});
}

if (hasHypertension) {
codes.push({
type: "ICD-10",
code: "I10",
description: "Essential (primary) hypertension",
units: "",
confidence: 0.9,
risk: "LOW",
});
}

return {
codes,
notes:
"Fallback billing engine used. Final provider and coder review is recommended before submission.",
};
}

function fallbackResponse(transcript: string, patientName?: string, payer?: string) {
const billingSummary = detectFallbackBilling(transcript);

return {
transcript,
soapNote: `Subjective:
${transcript}

Objective:
- Objective findings should be confirmed by clinician review.

Assessment:
- Preliminary assessment generated from transcript.
- Final diagnosis should be confirmed before billing.

Plan:
- Confirm history, exam, and medical decision making
- Confirm diagnosis and final treatment plan
- Review billing codes before submission`,
billingSummary,
claimDraft: {
patient: patientName || "Not provided",
payer: payer || "Not provided",
dateOfService: "Date of encounter",
provider: "Not provided",
services: billingSummary.codes
.filter((c) => c.type.toUpperCase().includes("CPT"))
.map((c) => ({
CPTCode: c.code,
description: c.description,
units: c.units || 1,
})),
diagnosisCodes: billingSummary.codes
.filter((c) => c.type.toUpperCase().includes("ICD"))
.map((c) => c.code),
notes:
"Claim-ready documentation draft generated from transcript. Final provider review recommended.",
},
};
}

function normalizeBillingSummary(raw: unknown, transcript: string): BillingSummaryShape {
if (!isRecord(raw)) {
return detectFallbackBilling(transcript);
}

const codesRaw: unknown[] = Array.isArray(raw.codes) ? raw.codes : [];
const codes: BillingCode[] = codesRaw
.filter(isRecord)
.map(item => ({
type: String(item?.type || "").trim() || "Item",
code: String(item?.code || "").trim() || "-",
description: String(item?.description || "").trim() || "Auto-generated",
units:
typeof item.units === "string" || typeof item.units === "number" ? item.units : "",
confidence:
typeof item?.confidence === "number"
? Math.max(0, Math.min(1, item.confidence))
: 0.75,
risk: String(item?.risk || "REVIEW").trim().toUpperCase(),
}))
.filter(item => item.code && item.code !== "-");

return {
codes: codes.length ? codes : detectFallbackBilling(transcript).codes,
notes: String(raw.notes || "").trim() || "Final coder/provider review recommended.",
};
}

export async function POST(req: Request) {
try {
const body = await req.json();
const transcript = String(body?.transcript || "").trim();
const patientName = String(body?.patientName || "").trim();
const payer = String(body?.payer || "").trim();

if (!transcript) {
return NextResponse.json(
{ error: "Transcript is required." },
{ status: 400 }
);
}

if (!openai) {
return NextResponse.json(fallbackResponse(transcript, patientName, payer));
}

const prompt = `
You are a medical coding and documentation expert.

Analyze the transcript and generate:

1. soapNote
A professional structured SOAP note.

2. billingSummary
STRICT JSON format:
{
"codes": [
{
"type": "CPT",
"code": "99214",
"description": "Office visit, established patient",
"units": 1,
"confidence": 0.92,
"risk": "LOW"
},
{
"type": "ICD-10",
"code": "M54.50",
"description": "Low back pain",
"units": "",
"confidence": 0.88,
"risk": "LOW"
}
],
"notes": "Brief justification"
}

3. claimDraft
A claim-ready documentation draft. This may be a string or structured JSON object.

Rules:
- Return only valid JSON
- Do not use markdown fences
- Do not invent clearly unsupported facts
- If uncertain, lower confidence and use MED or HIGH risk
- Use realistic coding logic based on transcript
- risk must be one of LOW, MED, HIGH

Patient Name: ${patientName || "Not provided"}
Payer: ${payer || "Not provided"}

Transcript:
${transcript}
`;

const completion = await openai.chat.completions.create({
model: "gpt-4.1-mini",
temperature: 0.2,
response_format: { type: "json_object" },
messages: [
{
role: "system",
content:
"You are a clinical documentation and medical billing assistant. Return only valid JSON.",
},
{
role: "user",
content: prompt,
},
],
});

const raw = completion.choices[0]?.message?.content || "{}";

let parsed: unknown;
try {
parsed = JSON.parse(raw);
} catch {
return NextResponse.json(fallbackResponse(transcript, patientName, payer));
}

if (!isRecord(parsed)) return NextResponse.json(fallbackResponse(transcript, patientName, payer));
const normalizedBilling = normalizeBillingSummary(parsed.billingSummary, transcript);

return NextResponse.json({
transcript,
soapNote:
toPlainText(parsed.soapNote) ||
fallbackResponse(transcript, patientName, payer).soapNote,
billingSummary: normalizedBilling,
claimDraft:
parsed.claimDraft ||
fallbackResponse(transcript, patientName, payer).claimDraft,
});
} catch {
console.error("Scribe billing failed.");

return NextResponse.json(
{ error: "Failed to process transcript." },
{ status: 500 }
);
}
}
