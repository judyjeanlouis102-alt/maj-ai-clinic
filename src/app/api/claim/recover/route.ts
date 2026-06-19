import { NextResponse } from "next/server";
import { buildClaimRecord } from "@/lib/claim-intake";
import { validateClaimRecord } from "@/lib/claim-validation";
import { evaluatePayerRules } from "@/lib/payer-rules";
import { buildDocumentationIntelligence } from "@/lib/documentation-intelligence";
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
const denialRecovery = buildDenialRecovery(
claimRecord,
validation,
payerRules,
documentationIntelligence
);

return NextResponse.json({
claimRecord,
validation,
payerRules,
denialRecovery,
});
} catch (error: any) {
console.error("CLAIM RECOVERY ERROR:", error);

return NextResponse.json(
{
error: "Failed to build denial recovery output.",
details: error?.message || "Unknown",
},
{ status: 500 }
);
}
}