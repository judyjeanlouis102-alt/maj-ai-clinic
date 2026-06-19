import { NextResponse } from "next/server";
import { buildClaimRecord } from "@/lib/claim-intake";
import { runClaimAutomation } from "@/lib/claim-ai";
import { validateClaimRecord } from "@/lib/claim-validation";
import { evaluatePayerRules } from "@/lib/payer-rules";
import { buildDocumentationIntelligence } from "@/lib/documentation-intelligence";
import { buildWorkflowDecision } from "@/lib/workflow-engine";
import { buildDenialRecovery } from "@/lib/denial-recovery";

export async function POST(req: Request) {
try {
const body = await req.json();

const claimText =
typeof body?.claimText === "string" ? body.claimText.trim() : "";
const payer =
typeof body?.payer === "string" ? body.payer.trim() : "";

if (!claimText) {
return NextResponse.json(
{ error: "Missing claimText" },
{ status: 400 }
);
}

const claimRecord = buildClaimRecord(claimText, payer);
const validation = validateClaimRecord(claimRecord);
const payerRules = evaluatePayerRules(claimRecord);
const automationResult = await runClaimAutomation(claimText, payer);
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
const denialRecovery = await buildDenialRecovery(
claimRecord,
validation,
payerRules,
documentationIntelligence
);

return NextResponse.json({
...automationResult,
claimRecord,
validation,
payerRules,
documentationIntelligence,
workflow,
denialRecovery,

autoFixSummary: documentationIntelligence.autoFixSummary,
improvedClaim: documentationIntelligence.improvedClaim,
finalStructuredClaim: documentationIntelligence.finalStructuredClaim,
submissionPacket: documentationIntelligence.submissionPacket,
recommendation: documentationIntelligence.recommendation,
medicalNecessityStatement:
documentationIntelligence.medicalNecessityStatement,
});
} catch (error: any) {
console.error("CLAIM ANALYZE ERROR:", error);

return NextResponse.json(
{
error: "Internal server error",
details: error?.message || "Unknown",
},
{ status: 500 }
);
}
}
