import type { ClaimRecord } from "@/lib/claim-intake";
import type { ClaimValidationResult } from "@/lib/claim-validation";
import type { PayerRuleResult } from "@/lib/payer-rules";

export type DocumentationIntelligenceResult = {
autoFixSummary: string;
medicalNecessityStatement: string;
improvedClaim: string;
finalStructuredClaim: string;
submissionPacket: string;
recommendation: string;
};

function clean(value?: string) {
return value?.trim() || "Not provided";
}

function toBullets(items: string[]) {
return items.length ? items.map((x) => `- ${x}`).join("\n") : "- None";
}

function buildMedicalNecessityStatement(claim: ClaimRecord) {
const diagnosis =
claim.diagnosisCodes.length > 0
? claim.diagnosisCodes.join(", ")
: "the documented condition";
const procedures =
claim.procedureCodes.length > 0
? claim.procedureCodes.map((p) => p.code).join(", ")
: "the billed service";
const dos = clean(claim.encounter.dateOfService);

return [
`Medical Necessity Statement:`,
`For clinician review only: reported service date ${dos}; reported diagnosis or condition: ${diagnosis}.`,
`Reported services: ${procedures}. Clinical indication is not established by code or narrative extraction alone.`,
`Final provider review should confirm that the clinical note, assessment, and plan fully support the billed service level and medical necessity.`,
].join("\n");
}

function buildAutoFixSummary(
claim: ClaimRecord,
validation: ClaimValidationResult,
payerRules: PayerRuleResult
) {
const parts: string[] = [];

if (validation.blockers.length > 0) {
parts.push(
`The claim has ${validation.blockers.length} blocker(s) that must be corrected before submission.`
);
} else if (validation.warnings.length > 0) {
parts.push(
`The claim has ${validation.warnings.length} warning(s) that should be reviewed to reduce denial risk.`
);
} else {
parts.push("The claim appears structurally complete based on current validation rules.");
}

if (!claim.documentation.medicalNecessityPresent) {
parts.push("Medical necessity evidence is missing or unverified; obtain the signed clinical documentation.");
}

if (payerRules.issues.length > 0) {
parts.push(
`Payer review recorded ${payerRules.issues.length} unresolved item(s); plan status: ${payerRules.payerKey}.`
);
}

parts.push(
"The final output reorganizes the documentation into a more insurance-friendly claim structure."
);

return parts.join(" ");
}

function buildImprovedNarrative(
claim: ClaimRecord,
validation: ClaimValidationResult,
payerRules: PayerRuleResult,
medicalNecessityStatement: string
) {
const diagnosis =
claim.diagnosisCodes.length > 0
? claim.diagnosisCodes.join(", ")
: "Not provided";

const procedures =
claim.procedureCodes.length > 0
? claim.procedureCodes
.map((p) =>
p.description
? `${p.code} (${p.description})`
: `${p.code}`
)
.join(", ")
: "Not provided";

return [
`IMPROVED CLAIM NARRATIVE`,
``,
`Patient Name: ${clean(claim.patient.fullName)}`,
`DOB: ${clean(claim.patient.dob)}`,
`Payer: ${clean(claim.payer.name)}`,
`Member ID: ${clean(claim.patient.memberId)}`,
`Claim Number: ${clean(claim.encounter.claimNumber)}`,
`Date of Service: ${clean(claim.encounter.dateOfService)}`,
`Provider: ${clean(claim.provider.name)}`,
`NPI: ${clean(claim.provider.npi)}`,
``,
`Diagnosis Code(s): ${diagnosis}`,
`Procedure Code(s): ${procedures}`,
`Total Charge: ${clean(claim.totalCharge)}`,
``,
medicalNecessityStatement,
``,
`Validation Readiness: ${validation.readiness}`,
`Payer Profile: ${payerRules.payerKey}`,
``,
`Cleaned Clinical Narrative:`,
clean(claim.documentation.cleanedNarrative),
].join("\n");
}

function buildFinalStructuredClaim(
claim: ClaimRecord,
validation: ClaimValidationResult,
payerRules: PayerRuleResult,
medicalNecessityStatement: string
) {
const procedureLines =
claim.procedureCodes.length > 0
? claim.procedureCodes
.map(
(p) =>
`- Code: ${p.code} | Units: ${p.units || "Not provided"} | Modifiers: ${
p.modifiers?.join(", ") || "None"
} | Description: ${p.description || "Not provided"}`
)
.join("\n")
: "- None";

const diagnosisLines =
claim.diagnosisCodes.length > 0
? claim.diagnosisCodes.map((d) => `- ${d}`).join("\n")
: "- None";

return [
`FINAL STRUCTURED CLAIM`,
`======================`,
``,
`PATIENT INFORMATION`,
`- Full Name: ${clean(claim.patient.fullName)}`,
`- First Name: ${clean(claim.patient.firstName)}`,
`- Last Name: ${clean(claim.patient.lastName)}`,
`- DOB: ${clean(claim.patient.dob)}`,
`- Member ID: ${clean(claim.patient.memberId)}`,
`- Group Number: ${clean(claim.patient.groupNumber)}`,
`- Gender: ${clean(claim.patient.gender)}`,
`- Address: ${clean(claim.patient.address)}`,
``,
`PAYER INFORMATION`,
`- Payer Name: ${clean(claim.payer.name)}`,
`- Payer ID: ${clean(claim.payer.payerId)}`,
`- Payer Profile: ${payerRules.payerKey}`,
``,
`PROVIDER INFORMATION`,
`- Provider Name: ${clean(claim.provider.name)}`,
`- NPI: ${clean(claim.provider.npi)}`,
`- TIN: ${clean(claim.provider.tin)}`,
`- Specialty: ${clean(claim.provider.specialty)}`,
`- Address: ${clean(claim.provider.address)}`,
``,
`ENCOUNTER INFORMATION`,
`- Claim Number: ${clean(claim.encounter.claimNumber)}`,
`- Date Of Service: ${clean(claim.encounter.dateOfService)}`,
`- Place Of Service: ${clean(claim.encounter.placeOfService)}`,
`- Visit Type: ${clean(claim.encounter.visitType)}`,
``,
`DIAGNOSIS CODE(S)`,
diagnosisLines,
``,
`PROCEDURE CODE(S)`,
procedureLines,
``,
`CHARGES`,
`- Total Charge: ${clean(claim.totalCharge)}`,
``,
medicalNecessityStatement,
``,
`VALIDATION SUMMARY`,
`- Score: ${validation.score}`,
`- Readiness: ${validation.readiness}`,
`- Blockers: ${validation.blockers.length}`,
`- Warnings: ${validation.warnings.length}`,
``,
`SOURCE NARRATIVE`,
clean(claim.documentation.cleanedNarrative),
].join("\n");
}

function buildSubmissionPacket(
claim: ClaimRecord,
validation: ClaimValidationResult,
payerRules: PayerRuleResult,
finalStructuredClaim: string
) {
const blockerTitles = validation.blockers.map((b) => b.title);
const payerIssueTitles = payerRules.issues.map((i) => `${i.severity}: ${i.title}`);

return [
`SUBMISSION PACKET`,
`================`,
``,
`HEADER`,
`- Claim ID: ${clean(claim.claimId)}`,
`- Payer: ${clean(claim.payer.name)}`,
`- Payer Profile: ${payerRules.payerKey}`,
`- Patient: ${clean(claim.patient.fullName)}`,
`- Date Of Service: ${clean(claim.encounter.dateOfService)}`,
`- Provider: ${clean(claim.provider.name)}`,
`- NPI: ${clean(claim.provider.npi)}`,
``,
`SUBMISSION READINESS`,
`- Validation Status: ${validation.readiness}`,
`- Validation Score: ${validation.score}`,
`- Blockers Present: ${validation.blockers.length > 0 ? "Yes" : "No"}`,
`- Payer Issues Present: ${payerRules.issues.length > 0 ? "Yes" : "No"}`,
``,
`BLOCKERS`,
toBullets(blockerTitles),
``,
`PAYER ISSUES`,
toBullets(payerIssueTitles),
``,
`PAYER NOTES`,
toBullets(payerRules.notes),
``,
`FINAL CLAIM`,
finalStructuredClaim,
].join("\n");
}

function buildRecommendation(
validation: ClaimValidationResult,
payerRules: PayerRuleResult
) {
const hasPayerBlocker = payerRules.issues.some((i) => i.severity === "BLOCKER");

if (validation.blockers.length > 0 || hasPayerBlocker) {
return "Do not submit yet. Resolve validation blockers and payer-specific blockers first.";
}

if (validation.warnings.length > 0 || payerRules.issues.length > 0) {
return "Review and improve the claim before submission to reduce denial risk.";
}

return "Claim appears ready for submission after final human verification.";
}

export function buildDocumentationIntelligence(
claim: ClaimRecord,
validation: ClaimValidationResult,
payerRules: PayerRuleResult
): DocumentationIntelligenceResult {
const medicalNecessityStatement = buildMedicalNecessityStatement(claim);
const autoFixSummary = buildAutoFixSummary(claim, validation, payerRules);
const improvedClaim = buildImprovedNarrative(
claim,
validation,
payerRules,
medicalNecessityStatement
);
const finalStructuredClaim = buildFinalStructuredClaim(
claim,
validation,
payerRules,
medicalNecessityStatement
);
const submissionPacket = buildSubmissionPacket(
claim,
validation,
payerRules,
finalStructuredClaim
);
const recommendation = buildRecommendation(validation, payerRules);

return {
autoFixSummary,
medicalNecessityStatement,
improvedClaim,
finalStructuredClaim,
submissionPacket,
recommendation,
};
}
