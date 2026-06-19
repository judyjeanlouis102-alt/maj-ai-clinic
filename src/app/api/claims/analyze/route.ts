import { NextResponse } from "next/server";

export const runtime = "nodejs";

const APPEAL_PROMPT = `
You are an expert medical billing auditor writing a payer-level appeal letter.

Your task is to generate a NON-GENERIC appeal letter.

STRICT RULES:
- Do NOT summarize vaguely.
- Do NOT say “documentation supports” without proof.
- You MUST cite specific clinical facts from the note.
- You MUST directly address the denial reason.
- You MUST explain why the ORIGINAL denial was incorrect OR why the corrected claim is appropriate.

FOR EVERY APPEAL:
Include:

1. Exact denial reason (quote or restate)
2. Specific clinical findings:
- Symptoms
- Exam findings (even if normal, say it)
- Duration
- Risk factors
3. Explain medical decision making level:
- Why 99213 / 99214 / 99215 is appropriate
4. Explain why removed procedures were not indicated (if corrected claim)
5. Explicit CPT to ICD-10 linkage explanation
6. Clear payer-facing reasoning (no fluff)

STYLE:
- Professional
- Direct
- Evidence-based
- No generic phrases

OUTPUT FORMAT:

Subject: Appeal for Claim – [Patient] – DOS [Date]

Dear Claims Review Team,

[Paragraph 1: State denial reason + correction]

[Paragraph 2: Specific clinical facts]
- Include symptoms
- Include exam findings
- Include duration

[Paragraph 3: Explain level of service clearly]

[Paragraph 4: Explain why procedures were removed or justified]

[Paragraph 5: CPT ↔ ICD linkage]

Conclusion: Request reconsideration with justification.

END.
`;

function fallbackAppeal(text: string) {
return {
status: "success",
route: "/api/claims/analyze",
finalDecision: "Appeal draft generated using fallback logic.",
appealLetter: {
subject: "Appeal for Claim Reconsideration",
body: `
Dear Claims Review Team,

We are requesting reconsideration of the claim based on the clinical documentation provided.

Denial Reason:
The submitted claim appears to have been denied due to insufficient documentation, lack of medical necessity support, or incomplete CPT-to-ICD linkage.

Clinical Documentation Reviewed:
${text || "No clinical text provided."}

Appeal Rationale:
The corrected claim should be reviewed based on the documented clinical encounter, the medical necessity of the supported services, and the relationship between the billed CPT code(s) and the documented ICD-10 diagnosis code(s). Any unsupported procedure lines should be removed or corrected, while supported evaluation and management services should be reprocessed according to the documentation.

Request:
Please reconsider and reprocess the claim based on the corrected documentation and payer-specific review standards.

Sincerely,

Billing Department
`.trim(),
},
};
}

export async function GET() {
return NextResponse.json({
status: "ok",
route: "/api/claims/analyze",
message: "Claims appeal analysis route is active.",
});
}

export async function POST(req: Request) {
try {
const body = await req.json();

const claimText = String(body?.text || body?.claimText || "").trim();

if (!claimText) {
return NextResponse.json(
{ error: "No claim text received." },
{ status: 400 }
);
}

const apiKey = process.env.OPENAI_API_KEY;

if (!apiKey) {
return NextResponse.json(fallbackAppeal(claimText));
}

const prompt = `
${APPEAL_PROMPT}

CLAIM / DENIAL / CLINICAL NOTE:
${claimText}

Return ONLY valid JSON in this exact format:
{
"status": "success",
"finalDecision": "string",
"appealLetter": {
"subject": "string",
"body": "string"
},
"missingClinicalInfo": ["string"],
"recommendedFixes": ["string"],
"riskLevel": "LOW | MODERATE | HIGH",
"approvalProbability": 0
}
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
return NextResponse.json(fallbackAppeal(claimText));
}

const parsed = JSON.parse(raw);
const content = parsed.choices?.[0]?.message?.content;

if (!content) {
return NextResponse.json(fallbackAppeal(claimText));
}

const result = JSON.parse(content);

return NextResponse.json({
status: "success",
route: "/api/claims/analyze",
...result,
});
} catch (error: any) {
return NextResponse.json(
{ error: error.message || "Claims analysis failed." },
{ status: 500 }
);
}
}