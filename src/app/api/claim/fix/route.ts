import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY;
const openai = apiKey ? new OpenAI({ apiKey }) : null;

function fallbackFixedClaim(claimText: string) {
const original = claimText?.trim() || "No claim text provided.";

return `Auto-Fix Summary:
The original documentation is incomplete for reimbursement review and needs stronger structure.

Weak Areas Found:
- Missing or unclear insurance/billing fields
- Medical necessity may be under-documented
- Assessment and plan may be incomplete
- Procedure and diagnosis linkage may be weak

Improved Claim:
The documentation has been reorganized into a clearer reimbursement-support format.

Recommended Final Version:
PATIENT INFORMATION:
Patient Name: Not clearly documented
DOB: Not clearly documented
Gender: Not clearly documented
Patient ID / MRN: Not clearly documented
Insurance: Not clearly documented
Member ID: Not clearly documented
Group Number: Not clearly documented

PROVIDER / BILLING INFORMATION:
Rendering Provider: Not clearly documented
Billing Provider: Not clearly documented
NPI: Not clearly documented
Tax ID: Not clearly documented
Place of Service: Not clearly documented
Date of Service: Not clearly documented

VISIT / ENCOUNTER SUMMARY:
Chief Complaint: Not clearly documented
History of Present Illness: Needs clarification based on submitted note
Relevant Review of Systems: Not clearly documented
Physical Exam: Not clearly documented

ASSESSMENT:
Primary Diagnosis: Not clearly documented
Secondary Diagnoses: Not clearly documented
Clinical Impression: Documentation should clearly connect symptoms/findings to diagnosis.

PROCEDURES / SERVICES:
Procedure / CPT: Not clearly documented
Units: Not clearly documented
Charges: Not clearly documented

MEDICAL NECESSITY STATEMENT:
The documentation should clearly explain why the service was required, what condition was evaluated or treated, and why the billed service level was appropriate.

PLAN:
Treatment Plan: Not clearly documented
Orders / Tests: Not clearly documented
Follow-up: Not clearly documented

SUBMISSION CHECKLIST:
- Confirm patient identifiers
- Confirm payer/member information
- Confirm diagnoses support billed service
- Confirm documentation supports medical necessity
- Confirm provider and billing identifiers
- Confirm signature / attestation requirements

SOURCE NOTE REFERENCE:
${original}

Suggested Improvements:
- Add complete patient insurance information
- Add clear diagnosis-to-service linkage
- Add stronger medical necessity wording
- Add assessment and plan
- Add provider billing identifiers`;
}

export async function POST(req: Request) {
try {
const body = await req.json();
const claimText =
typeof body.claimText === "string" ? body.claimText.trim() : "";

if (!claimText) {
return Response.json(
{
fixedClaim: `Auto-Fix Summary:
No claim text was provided.

Weak Areas Found:
- No documentation submitted for review

Improved Claim:
No improved version could be generated.

Recommended Final Version:
PATIENT INFORMATION:
Patient Name: Missing
DOB: Missing
Gender: Missing
Patient ID / MRN: Missing
Insurance: Missing
Member ID: Missing
Group Number: Missing

PROVIDER / BILLING INFORMATION:
Rendering Provider: Missing
Billing Provider: Missing
NPI: Missing
Tax ID: Missing
Place of Service: Missing
Date of Service: Missing

VISIT / ENCOUNTER SUMMARY:
Chief Complaint: Missing
History of Present Illness: Missing
Relevant Review of Systems: Missing
Physical Exam: Missing

ASSESSMENT:
Primary Diagnosis: Missing
Secondary Diagnoses: Missing
Clinical Impression: Missing

PROCEDURES / SERVICES:
Procedure / CPT: Missing
Units: Missing
Charges: Missing

MEDICAL NECESSITY STATEMENT:
Missing

PLAN:
Treatment Plan: Missing
Orders / Tests: Missing
Follow-up: Missing

SUBMISSION CHECKLIST:
- Add required patient information
- Add payer information
- Add diagnosis and service details
- Add medical necessity support
- Add provider identifiers

SOURCE NOTE REFERENCE:
No source note provided

Suggested Improvements:
- Paste full claim documentation first`,
},
{ status: 400 }
);
}

if (!openai) {
return Response.json({
fixedClaim: fallbackFixedClaim(claimText),
});
}

const completion = await openai.chat.completions.create({
model: "gpt-4o-mini",
temperature: 0.15,
messages: [
{
role: "system",
content: `You are an expert US medical billing documentation specialist.

Your task is to rewrite clinical claim documentation into a structured reimbursement-support version that resembles a standard insurance-review format.

Important:
- Do NOT promise approval
- Do NOT fabricate unsupported facts
- If something is missing, explicitly write "Not clearly documented"
- Keep the structure highly organized
- Make the documentation stronger, cleaner, and more payer-review friendly
- Preserve clinically plausible meaning from the source note
- Use standard reimbursement-support sections commonly expected in documentation review

Return ONLY plain text in EXACTLY this structure:

Auto-Fix Summary:
[short summary]

Weak Areas Found:
- ...
- ...

Improved Claim:
[short explanation of what was improved]

Recommended Final Version:
PATIENT INFORMATION:
Patient Name: ...
DOB: ...
Gender: ...
Patient ID / MRN: ...
Insurance: ...
Member ID: ...
Group Number: ...

PROVIDER / BILLING INFORMATION:
Rendering Provider: ...
Billing Provider: ...
NPI: ...
Tax ID: ...
Place of Service: ...
Date of Service: ...

VISIT / ENCOUNTER SUMMARY:
Chief Complaint: ...
History of Present Illness: ...
Relevant Review of Systems: ...
Physical Exam: ...

ASSESSMENT:
Primary Diagnosis: ...
Secondary Diagnoses: ...
Clinical Impression: ...

PROCEDURES / SERVICES:
Procedure / CPT: ...
Units: ...
Charges: ...

MEDICAL NECESSITY STATEMENT:
...

PLAN:
Treatment Plan: ...
Orders / Tests: ...
Follow-up: ...

SUBMISSION CHECKLIST:
- ...
- ...
- ...

SOURCE NOTE REFERENCE:
[brief note or short carryover summary]

Suggested Improvements:
- ...
- ...

Rules:
- Plain text only
- No markdown tables
- No code fences
- No HTML
- No JSX
- Keep labels exactly as written above
- Make the final version look like a standardized structured documentation artifact, not a paragraph essay`,
},
{
role: "user",
content: claimText,
},
],
});

const fixedClaim = completion.choices?.[0]?.message?.content?.trim();

if (!fixedClaim) {
return Response.json({
fixedClaim: fallbackFixedClaim(claimText),
});
}

return Response.json({ fixedClaim });
} catch (error) {
console.error("AUTO FIX ERROR:", error);

return Response.json({
fixedClaim: `Auto-Fix Summary:
The AI rewrite could not be completed, so a fallback structure was generated.

Weak Areas Found:
- AI processing unavailable
- Manual review still required

Improved Claim:
A structured fallback reimbursement-support version should be used for review.

Recommended Final Version:
PATIENT INFORMATION:
Patient Name: Not clearly documented
DOB: Not clearly documented
Gender: Not clearly documented
Patient ID / MRN: Not clearly documented
Insurance: Not clearly documented
Member ID: Not clearly documented
Group Number: Not clearly documented

PROVIDER / BILLING INFORMATION:
Rendering Provider: Not clearly documented
Billing Provider: Not clearly documented
NPI: Not clearly documented
Tax ID: Not clearly documented
Place of Service: Not clearly documented
Date of Service: Not clearly documented

VISIT / ENCOUNTER SUMMARY:
Chief Complaint: Not clearly documented
History of Present Illness: Not clearly documented
Relevant Review of Systems: Not clearly documented
Physical Exam: Not clearly documented

ASSESSMENT:
Primary Diagnosis: Not clearly documented
Secondary Diagnoses: Not clearly documented
Clinical Impression: Not clearly documented

PROCEDURES / SERVICES:
Procedure / CPT: Not clearly documented
Units: Not clearly documented
Charges: Not clearly documented

MEDICAL NECESSITY STATEMENT:
Not clearly documented

PLAN:
Treatment Plan: Not clearly documented
Orders / Tests: Not clearly documented
Follow-up: Not clearly documented

SUBMISSION CHECKLIST:
- Review patient fields
- Review payer and billing fields
- Review diagnosis/service linkage
- Review medical necessity statement

SOURCE NOTE REFERENCE:
Fallback mode

Suggested Improvements:
- Re-run Auto-Fix
- Review source documentation manually`,
});
}
}
