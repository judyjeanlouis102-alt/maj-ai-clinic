import type { ClaimRecord } from "@/lib/claim-intake";

export type ValidationSeverity = "BLOCKER" | "WARNING" | "PASS";

export type ValidationIssue = {
field: string;
severity: ValidationSeverity;
title: string;
message: string;
recommendation: string;
};

export type ClaimValidationResult = {
score: number;
readiness: "NOT_READY" | "REVIEW" | "READY";
blockers: ValidationIssue[];
warnings: ValidationIssue[];
passes: ValidationIssue[];
allIssues: ValidationIssue[];
};

function isValidNpi(npi?: string) {
if (!npi) return false;
if (!/^\d{10}$/.test(npi)) return false;
const digits = ("80840" + npi).split("").map(Number);
return digits.reverse().reduce((sum, digit, i) => { const n = i % 2 ? digit * 2 : digit; return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
}

function hasRealValue(value?: string) {
return !!value && value.trim().length > 0 && value.trim().toLowerCase() !== "not provided";
}

function pushIssue(
list: ValidationIssue[],
field: string,
severity: ValidationSeverity,
title: string,
message: string,
recommendation: string
) {
list.push({
field,
severity,
title,
message,
recommendation,
});
}

export function validateClaimRecord(claim: ClaimRecord): ClaimValidationResult {
const blockers: ValidationIssue[] = [];
const warnings: ValidationIssue[] = [];
const passes: ValidationIssue[] = [];

// Patient checks
if (!hasRealValue(claim.patient.fullName)) {
pushIssue(
blockers,
"patient.fullName",
"BLOCKER",
"Missing patient name",
"Patient full name is missing.",
"Add the patient full name before submission."
);
} else {
pushIssue(
passes,
"patient.fullName",
"PASS",
"Patient name present",
"Patient name was found.",
"No action needed."
);
}

if (!hasRealValue(claim.patient.dob)) {
pushIssue(
blockers,
"patient.dob",
"BLOCKER",
"Missing date of birth",
"Patient DOB is required for claim integrity.",
"Add the patient DOB."
);
} else {
pushIssue(
passes,
"patient.dob",
"PASS",
"DOB present",
"Patient DOB was found.",
"No action needed."
);
}

if (!hasRealValue(claim.patient.memberId)) {
pushIssue(
warnings,
"patient.memberId",
"WARNING",
"Missing member ID",
"Insurance/member ID is not clearly documented.",
"Add member/subscriber ID for cleaner payer routing."
);
} else {
pushIssue(
passes,
"patient.memberId",
"PASS",
"Member ID present",
"Insurance/member ID was found.",
"No action needed."
);
}

// Payer checks
if (!hasRealValue(claim.payer.name)) {
pushIssue(
blockers,
"payer.name",
"BLOCKER",
"Missing payer",
"Payer/insurance name is missing.",
"Add payer name before submission."
);
} else {
pushIssue(
passes,
"payer.name",
"PASS",
"Payer present",
"Payer name was found.",
"No action needed."
);
}

if (!hasRealValue(claim.payer.payerId)) {
pushIssue(
warnings,
"payer.payerId",
"WARNING",
"Missing payer ID",
"Payer ID is not present.",
"Add payer ID if available to reduce routing issues."
);
} else {
pushIssue(
passes,
"payer.payerId",
"PASS",
"Payer ID present",
"Payer ID was found.",
"No action needed."
);
}

// Provider checks
if (!hasRealValue(claim.provider.name)) {
pushIssue(
blockers,
"provider.name",
"BLOCKER",
"Missing provider name",
"Provider name is missing.",
"Add rendering or billing provider name."
);
} else {
pushIssue(
passes,
"provider.name",
"PASS",
"Provider present",
"Provider name was found.",
"No action needed."
);
}

if (!isValidNpi(claim.provider.npi)) {
pushIssue(
blockers,
"provider.npi",
"BLOCKER",
"Missing or invalid NPI",
"NPI is missing or not a valid 10-digit number.",
"Add a valid 10-digit NPI."
);
} else {
pushIssue(
passes,
"provider.npi",
"PASS",
"Valid NPI",
"NPI appears valid.",
"No action needed."
);
}

// Encounter checks
if (!hasRealValue(claim.encounter.dateOfService)) {
pushIssue(
blockers,
"encounter.dateOfService",
"BLOCKER",
"Missing date of service",
"Date of service is required.",
"Add the correct date of service."
);
} else {
pushIssue(
passes,
"encounter.dateOfService",
"PASS",
"Date of service present",
"DOS was found.",
"No action needed."
);
}

if (!hasRealValue(claim.encounter.placeOfService)) {
pushIssue(
warnings,
"encounter.placeOfService",
"WARNING",
"Missing place of service",
"Place of service is not clearly documented.",
"Add place of service when available."
);
} else {
pushIssue(
passes,
"encounter.placeOfService",
"PASS",
"Place of service present",
"Place of service was found.",
"No action needed."
);
}

// Coding checks
if (!claim.diagnosisCodes.length) {
pushIssue(
blockers,
"diagnosisCodes",
"BLOCKER",
"Missing diagnosis code",
"No ICD diagnosis code was detected.",
"Add at least one diagnosis code."
);
} else {
pushIssue(
passes,
"diagnosisCodes",
"PASS",
"Diagnosis code present",
"At least one diagnosis code was found.",
"No action needed."
);
}

if (!claim.procedureCodes.length) {
pushIssue(
blockers,
"procedureCodes",
"BLOCKER",
"Missing procedure code",
"No CPT/procedure code was detected.",
"Add at least one CPT/procedure code."
);
} else {
pushIssue(
passes,
"procedureCodes",
"PASS",
"Procedure code present",
"At least one CPT/procedure code was found.",
"No action needed."
);
}

// Documentation checks
if (!claim.documentation.medicalNecessityPresent) {
pushIssue(
warnings,
"documentation.medicalNecessityPresent",
"WARNING",
"Weak medical necessity support",
"Medical necessity language is not clearly present.",
"Add a sentence explaining why the service was medically necessary."
);
} else {
pushIssue(
passes,
"documentation.medicalNecessityPresent",
"PASS",
"Medical necessity detected",
"Medical necessity language appears present.",
"No action needed."
);
}

if (claim.source === "denial_letter" && !hasRealValue(claim.documentation.denialReason)) {
pushIssue(
warnings,
"documentation.denialReason",
"WARNING",
"Denial reason not clearly captured",
"Claim appears denial-related but denial reason was not structured.",
"Capture the denial reason to guide correction and appeal."
);
} else if (claim.source === "denial_letter" && hasRealValue(claim.documentation.denialReason)) {
pushIssue(
passes,
"documentation.denialReason",
"PASS",
"Denial reason captured",
"Denial reason was extracted.",
"No action needed."
);
}

// Score calculation
const blockerPenalty = blockers.length * 18;
const warningPenalty = warnings.length * 7;

let score = 100 - blockerPenalty - warningPenalty;
if (score < 0) score = 0;

let readiness: "NOT_READY" | "REVIEW" | "READY" = "READY";
if (blockers.length > 0) readiness = "NOT_READY";
else if (warnings.length > 0) readiness = "REVIEW";

return {
score,
readiness,
blockers,
warnings,
passes,
allIssues: [...blockers, ...warnings, ...passes],
};
}
