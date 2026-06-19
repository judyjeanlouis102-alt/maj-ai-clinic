import type { ClaimRecord } from "@/lib/claim-intake";

export type PayerRuleIssue = {
severity: "BLOCKER" | "WARNING" | "INFO";
title: string;
message: string;
recommendation: string;
};

export type PayerRuleResult = {
payerKey: string;
detectedPayer: string;
requiredFields: string[];
notes: string[];
issues: PayerRuleIssue[];
};

type PayerRuleProfile = {
key: string;
aliases: string[];
requiredFields: string[];
notes: string[];
evaluate: (claim: ClaimRecord) => PayerRuleIssue[];
};

function hasValue(value?: string) {
return !!value && value.trim().length > 0 && value.trim().toLowerCase() !== "not provided";
}

function hasProcedure(claim: ClaimRecord, code: string) {
return claim.procedureCodes.some((p) => p.code === code);
}

function hasDiagnosis(claim: ClaimRecord, codeStartsWith: string) {
return claim.diagnosisCodes.some((d) => d.toUpperCase().startsWith(codeStartsWith.toUpperCase()));
}

function normalizePayerName(name?: string) {
return (name || "").trim().toUpperCase();
}

const payerProfiles: PayerRuleProfile[] = [
{
key: "MEDICARE",
aliases: ["MEDICARE", "MEDICARE PART B", "CMS"],
requiredFields: [
"patient.fullName",
"patient.dob",
"payer.name",
"provider.name",
"provider.npi",
"encounter.dateOfService",
"diagnosisCodes",
"procedureCodes",
"documentation.medicalNecessityPresent",
],
notes: [
"Medicare is highly sensitive to medical necessity support.",
"Level-of-service documentation should match the billed CPT.",
"Labs and imaging often need strong clinical justification.",
],
evaluate: (claim) => {
const issues: PayerRuleIssue[] = [];

if (!claim.documentation.medicalNecessityPresent) {
issues.push({
severity: "BLOCKER",
title: "Medical necessity missing for Medicare",
message: "Medicare claims are highly exposed when medical necessity is not clearly documented.",
recommendation: "Add explicit medical necessity language tied to diagnosis, symptoms, and treatment need.",
});
}

if ((hasProcedure(claim, "83036") || hasProcedure(claim, "72148")) && !claim.documentation.medicalNecessityPresent) {
issues.push({
severity: "WARNING",
title: "Service may need stronger Medicare justification",
message: "Ordered lab/imaging service may need stronger medical necessity support.",
recommendation: "Document why the ordered service was clinically indicated and how it affects management.",
});
}

return issues;
},
},
{
key: "UNITEDHEALTHCARE",
aliases: ["UNITEDHEALTHCARE", "UNITED HEALTHCARE", "UHC", "UNITED"],
requiredFields: [
"patient.fullName",
"patient.dob",
"patient.memberId",
"payer.name",
"provider.name",
"provider.npi",
"encounter.dateOfService",
"diagnosisCodes",
"procedureCodes",
],
notes: [
"UnitedHealthcare often rejects claims with weak patient insurance identification.",
"Provider identity and routing details matter.",
"Coding-to-documentation consistency should be clear.",
],
evaluate: (claim) => {
const issues: PayerRuleIssue[] = [];

if (!hasValue(claim.patient.memberId)) {
issues.push({
severity: "BLOCKER",
title: "Member ID missing for UnitedHealthcare",
message: "UnitedHealthcare claims are vulnerable when subscriber/member ID is missing.",
recommendation: "Add the member/subscriber ID before submission.",
});
}

if (!hasValue(claim.provider.npi)) {
issues.push({
severity: "BLOCKER",
title: "NPI missing for UnitedHealthcare",
message: "Provider NPI is required for accurate claim routing.",
recommendation: "Add a valid 10-digit NPI.",
});
}

if (!hasValue(claim.payer.payerId)) {
issues.push({
severity: "WARNING",
title: "Payer ID not present",
message: "Payer ID is not clearly documented.",
recommendation: "Add payer ID to reduce routing or clearing errors.",
});
}

return issues;
},
},
{
key: "AETNA",
aliases: ["AETNA"],
requiredFields: [
"patient.fullName",
"patient.dob",
"patient.memberId",
"payer.name",
"provider.name",
"provider.npi",
"encounter.dateOfService",
"diagnosisCodes",
"procedureCodes",
"documentation.medicalNecessityPresent",
],
notes: [
"Aetna frequently denies for incomplete documentation and weak medical necessity wording.",
"Diagnosis-to-service linkage should be easy to understand.",
"Provider and patient identifiers should be complete.",
],
evaluate: (claim) => {
const issues: PayerRuleIssue[] = [];

if (!claim.documentation.medicalNecessityPresent) {
issues.push({
severity: "WARNING",
title: "Medical necessity not clearly stated for Aetna",
message: "Aetna claims are stronger when the note clearly explains why the service was needed.",
recommendation: "Add a short necessity statement connected to the diagnosis and symptoms.",
});
}

if (!hasValue(claim.patient.memberId)) {
issues.push({
severity: "BLOCKER",
title: "Member ID missing for Aetna",
message: "Member ID is required for cleaner payer processing.",
recommendation: "Add the insurance/member ID.",
});
}

if (claim.diagnosisCodes.length === 0 || claim.procedureCodes.length === 0) {
issues.push({
severity: "BLOCKER",
title: "Diagnosis-to-procedure linkage incomplete",
message: "Aetna review is weaker when diagnosis and service are not both clearly present.",
recommendation: "Make sure ICD and CPT/service are both documented clearly.",
});
}

return issues;
},
},
{
key: "MEDICAID",
aliases: ["MEDICAID"],
requiredFields: [
"patient.fullName",
"patient.dob",
"patient.memberId",
"payer.name",
"provider.name",
"provider.npi",
"encounter.dateOfService",
"diagnosisCodes",
"procedureCodes",
],
notes: [
"Medicaid claims are often blocked by eligibility, identifier, or authorization issues.",
"Patient member ID and payer details should be complete.",
"High-cost or specialty services may require authorization review.",
],
evaluate: (claim) => {
const issues: PayerRuleIssue[] = [];

if (!hasValue(claim.patient.memberId)) {
issues.push({
severity: "BLOCKER",
title: "Member ID missing for Medicaid",
message: "Medicaid claims are highly exposed when the patient member ID is absent.",
recommendation: "Add the Medicaid member ID before submission.",
});
}

if (!hasValue(claim.payer.name)) {
issues.push({
severity: "BLOCKER",
title: "Payer name missing for Medicaid",
message: "The payer name must be explicit for Medicaid routing.",
recommendation: "Add payer/plan name.",
});
}

return issues;
},
},
{
key: "GENERIC_COMMERCIAL",
aliases: [],
requiredFields: [
"patient.fullName",
"patient.dob",
"payer.name",
"provider.name",
"provider.npi",
"encounter.dateOfService",
"diagnosisCodes",
"procedureCodes",
],
notes: [
"Generic commercial payer rules applied.",
"Complete patient, provider, diagnosis, and procedure data before submission.",
],
evaluate: (claim) => {
const issues: PayerRuleIssue[] = [];

if (!hasValue(claim.payer.name)) {
issues.push({
severity: "BLOCKER",
title: "Payer not identified",
message: "Commercial payer cannot be validated without a payer name.",
recommendation: "Add payer name and payer ID if available.",
});
}

if (!claim.documentation.medicalNecessityPresent) {
issues.push({
severity: "WARNING",
title: "Medical necessity support is weak",
message: "Commercial claims are safer when necessity language is clearly stated.",
recommendation: "Add a concise statement of clinical necessity.",
});
}

return issues;
},
},
];

function matchPayerProfile(payerName: string): PayerRuleProfile {
const normalized = normalizePayerName(payerName);

for (const profile of payerProfiles) {
if (profile.aliases.some((alias) => normalized.includes(alias))) {
return profile;
}
}

return payerProfiles.find((p) => p.key === "GENERIC_COMMERCIAL")!;
}

export function evaluatePayerRules(claim: ClaimRecord): PayerRuleResult {
const payerName = claim.payer.name || "";
const profile = matchPayerProfile(payerName);
const issues = profile.evaluate(claim);

return {
payerKey: profile.key,
detectedPayer: payerName || "Unknown",
requiredFields: profile.requiredFields,
notes: profile.notes,
issues,
};
}
