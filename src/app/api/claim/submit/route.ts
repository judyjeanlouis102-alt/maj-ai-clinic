import { NextResponse } from "next/server";
import { buildClaimRecord } from "@/lib/claim-intake";
import { validateClaimRecord } from "@/lib/claim-validation";
import { evaluatePayerRules } from "@/lib/payer-rules";
import { buildDocumentationIntelligence } from "@/lib/documentation-intelligence";
import { buildWorkflowDecision } from "@/lib/workflow-engine";
import { getSubmissionAdapter } from "@/lib/submission-adapters";

export async function POST(req: Request) {
try {
const body = await req.json();

const claimText =
typeof body?.claimText === "string" ? body.claimText.trim() : "";
const payer =
typeof body?.payer === "string" ? body.payer.trim() : "";
const adapterName =
typeof body?.adapter === "string" ? body.adapter.trim() : "mock";

if (!claimText) {
return NextResponse.json(
{ error: "Claim text is required." },
{ status: 400 }
);
}

const claimRecord = buildClaimRecord(claimText, payer);
const validation = validateClaimRecord(claimRecord);
const payerRules = evaluatePayerRules(claimRecord);
const documentationIntelligence = buildDocumentationIntelligence(
claimRecord,
validation,
payerRules
);
const workflow = buildWorkflowDecision({
claim: claimRecord,
validation,
payerRules,
docs: documentationIntelligence,
});

if (adapterName.toLowerCase() !== "mock") return NextResponse.json({error: "Live clearinghouse integration is not configured."}, {status: 503});
const adapter = getSubmissionAdapter(adapterName);

const submission = await adapter.submitClaim({
claim: claimRecord,
workflow,
packet: documentationIntelligence.submissionPacket,
});

return NextResponse.json({
ok: submission.ok,
status: submission.status,
message: submission.message,
payer: claimRecord.payer.name || "Unknown",
packet: documentationIntelligence.submissionPacket,
workflow,
submission: {
adapter: submission.adapter,
externalId: submission.externalId,
submittedAt: submission.submittedAt,
rawResponse: submission.rawResponse,
},
});
} catch (error: any) {
console.error("Claim operation failed.");

return NextResponse.json(
{
error: "Failed to submit claim.",

},
{ status: 500 }
);
}
}
