import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;
const openai = apiKey ? new OpenAI({ apiKey }) : null;

function fallbackPacket(body: {
patientName?: string;
insurance?: string;
claimNumber?: string;
date?: string;
claimText?: string;
}) {
const patientName = body.patientName?.trim() || "Not provided";
const insurance = body.insurance?.trim() || "Not provided";
const claimNumber = body.claimNumber?.trim() || "Not provided";
const date = body.date?.trim() || "Not provided";
const claimText = body.claimText?.trim() || "Not provided";

return `Submission readiness:
Needs review

Extracted fields:
- Patient name: ${patientName}
- Insurance: ${insurance}
- Claim number: ${claimNumber}
- Date of service: ${date}
- Diagnosis: Not clearly extracted
- Procedure / service: Not clearly extracted
- Provider: Not clearly extracted

Missing required fields:
- Diagnosis
- Procedure / service details
- Provider information
- Medical necessity support

Cleaned claim summary:
${claimText}

Submission notes:
- Review the note before submission
- Add diagnosis and procedure details
- Add provider information
- Strengthen medical necessity

Final action:
Hold submission until missing fields are completed.`;
}

export async function POST(req: Request) {
try {
const body = await req.json();

const patientName =
typeof body.patientName === "string" ? body.patientName.trim() : "";
const insurance =
typeof body.insurance === "string" ? body.insurance.trim() : "";
const claimNumber =
typeof body.claimNumber === "string" ? body.claimNumber.trim() : "";
const date = typeof body.date === "string" ? body.date.trim() : "";
const claimText =
typeof body.claimText === "string" ? body.claimText.trim() : "";

if (!claimText) {
return Response.json(
{
packet: `Submission readiness:
Hold submission

Extracted fields:
- Patient name: ${patientName || "Not provided"}
- Insurance: ${insurance || "Not provided"}
- Claim number: ${claimNumber || "Not provided"}
- Date of service: ${date || "Not provided"}

Missing required fields:
- Claim or clinical documentation text
- Diagnosis
- Procedure / service details
- Medical necessity support
- Provider information

Cleaned claim summary:
No documentation was provided.

Submission notes:
- Paste the full clinical note or claim details
- Add diagnosis
- Add procedure or service information
- Add provider and payer details
- Add medical necessity support

Final action:
Do not submit yet.`,
},
{ status: 400 }
);
}

if (!openai) {
return Response.json({
packet: fallbackPacket({
patientName,
insurance,
claimNumber,
date,
claimText,
}),
});
}

const systemPrompt = `
You are an expert US medical billing submission assistant.

Your task is to convert the user's claim/documentation into a structured pre-submission packet.

You must review the claim and output ONLY plain text in EXACTLY this structure:

Submission readiness:
Ready to submit or Needs review or Hold submission

Extracted fields:
- Patient name: ...
- Insurance: ...
- Claim number: ...
- Date of service: ...
- Diagnosis: ...
- Procedure / service: ...
- Provider: ...

Missing required fields:
- ...
- ...

Cleaned claim summary:
[Write a concise, professional, billing-ready summary paragraph]

Submission notes:
- ...
- ...
- ...

Final action:
[Clear next step]

Rules:
- Plain text only
- No HTML
- No JSX
- No code fences
- No markdown tables
- Be specific
- If something is not present, say "Not clearly documented"
- If there are no missing required fields, write:
- None clearly identified
- Be practical and clinic-friendly
`;

const userPrompt = `
Patient Name: ${patientName || "Not provided"}
Insurance: ${insurance || "Not provided"}
Claim Number: ${claimNumber || "Not provided"}
Date: ${date || "Not provided"}

Claim / documentation text:
${claimText}
`;

const completion = await openai.chat.completions.create({
model: "gpt-4o-mini",
temperature: 0.2,
messages: [
{ role: "system", content: systemPrompt },
{ role: "user", content: userPrompt },
],
});

const packet = completion.choices?.[0]?.message?.content?.trim();

if (!packet) {
return Response.json({
packet: fallbackPacket({
patientName,
insurance,
claimNumber,
date,
claimText,
}),
});
}

return Response.json({ packet });
} catch (error) {
console.error("SUBMIT PACKET ERROR:", error);

return Response.json({
packet: `Submission readiness:
Needs review

Extracted fields:
- Patient name: Not available
- Insurance: Not available
- Claim number: Not available
- Date of service: Not available
- Diagnosis: Not clearly extracted
- Procedure / service: Not clearly extracted
- Provider: Not clearly extracted

Missing required fields:
- Full AI extraction unavailable

Cleaned claim summary:
The system could not fully generate the submission packet because of a processing error.

Submission notes:
- Re-run the packet generator
- Review the documentation manually
- Confirm all billing fields before submission

Final action:
Hold submission until the packet is reviewed again.`,
});
}
}
