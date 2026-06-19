export type ClaimSource = "manual" | "scribe" | "ehr" | "denial_letter";

export type ClaimProcedure = {
code: string;
units?: number;
modifiers?: string[];
description?: string;
};

export type ClaimRecord = {
claimId: string;
source: ClaimSource;
rawText: string;

patient: {
fullName: string;
firstName: string;
lastName: string;
dob: string;
memberId?: string;
groupNumber?: string;
gender?: string;
address?: string;
};

payer: {
name: string;
payerId?: string;
planType?: string;
};

provider: {
name: string;
npi?: string;
tin?: string;
specialty?: string;
address?: string;
};

encounter: {
dateOfService: string;
placeOfService?: string;
visitType?: string;
claimNumber?: string;
};

diagnosisCodes: string[];
procedureCodes: ClaimProcedure[];
totalCharge?: string;

documentation: {
medicalNecessityPresent: boolean;
denialReason?: string;
actionRequired?: string;
cleanedNarrative: string;
};
};

function normalizeWhitespace(text: string) {
return text
.replace(/\r/g, "")
.replace(/\t/g, " ")
.replace(/[ ]{2,}/g, " ")
.trim();
}

function cleanValue(value?: string) {
if (!value) return "";
return value.replace(/\s+/g, " ").trim();
}

function isBadCapturedValue(value?: string) {
const v = cleanValue(value).toUpperCase();
if (!v) return true;

const blocked = new Set([
"INFORMATION",
"PATIENT INFORMATION",
"PROVIDER INFORMATION",
"VISIT DETAILS",
"DIAGNOSIS CODES",
"DIAGNOSIS CODES ICD-10",
"PROCEDURE CODES",
"PROCEDURE CODES CPT",
"BILLED AMOUNT",
"DENIAL LETTER",
"ACTION REQUIRED",
"REASON FOR DENIAL",
"STATUS",
"CHARGES",
"CLAIM",
"PATIENT",
"PROVIDER",
"PAYER",
]);

if (blocked.has(v)) return true;

if (/^[A-Z ]+$/.test(v) && v.length > 18) return true;

return false;
}

function safeCapturedValue(value?: string) {
const cleaned = cleanValue(value);
return isBadCapturedValue(cleaned) ? "" : cleaned;
}

function findValue(text: string, patterns: RegExp[]) {
for (const pattern of patterns) {
const match = text.match(pattern);
const value = safeCapturedValue(match?.[1]);
if (value) return value;
}
return "";
}

function splitName(fullName: string) {
const clean = fullName.trim();
if (!clean) {
return { firstName: "", lastName: "" };
}

const parts = clean.split(/\s+/);
if (parts.length === 1) {
return { firstName: parts[0], lastName: "" };
}

return {
firstName: parts.slice(0, -1).join(" "),
lastName: parts[parts.length - 1],
};
}

function detectSource(text: string): ClaimSource {
const lower = text.toLowerCase();

if (lower.includes("reason for denial") || lower.includes("denial letter")) {
return "denial_letter";
}

if (
lower.includes("subjective:") ||
lower.includes("objective:") ||
lower.includes("assessment:") ||
lower.includes("plan:")
) {
return "scribe";
}

return "manual";
}

function extractPatientName(text: string) {
return (
findValue(text, [
/patient name[:\s]+([A-Za-z][A-Za-z ,.'-]+)/i,
/patient[:\s]+([A-Za-z][A-Za-z ,.'-]{3,})/i,
]) ||
safeCapturedValue(
text.match(/Patient:\s*([A-Z][a-z]+(?: [A-Z][a-z]+)+)/)?.[1]
) ||
""
);
}

function extractProviderName(text: string) {
return (
findValue(text, [
/provider name[:\s]+([A-Za-z][A-Za-z ,.'-]+)/i,
/rendering provider[:\s]+([A-Za-z][A-Za-z ,.'-]+)/i,
/provider[:\s]+(Dr\.?\s+[A-Za-z][A-Za-z ,.'-]+)/i,
]) ||
safeCapturedValue(
text.match(/Provider:\s*(Dr\.?\s+[A-Z][a-z]+(?: [A-Z][a-z]+)+)/)?.[1]
) ||
""
);
}

function parseDiagnosisCodes(text: string): string[] {
const codes = new Set<string>();
const matches = text.match(/\b[A-TV-Z][0-9][0-9AB](?:\.\d{1,4})?\b/g) || [];

for (const code of matches) {
codes.add(code.toUpperCase());
}

return [...codes];
}

function parseProcedureLines(text: string): ClaimProcedure[] {
const procedures: ClaimProcedure[] = [];
const seen = new Set<string>();

const directLines = text.split("\n").map((line) => line.trim());

for (const line of directLines) {
const m = line.match(/^(\d{5})\s*[—\-:]\s*(.+)$/);
if (m) {
const code = m[1].trim();
const description = cleanValue(m[2]);

if (!seen.has(code)) {
procedures.push({
code,
description,
units: 1,
});
seen.add(code);
}
}
}

const genericCodes = text.match(/\b\d{5}\b/g) || [];
for (const code of genericCodes) {
if (!seen.has(code)) {
procedures.push({
code,
units: 1,
});
seen.add(code);
}
}

return procedures;
}

function findBestDateOfService(text: string) {
return (
findValue(text, [
/date of service[:\s]+([0-9/.-]+)/i,
/dos[:\s]+([0-9/.-]+)/i,
/encounter date[:\s]+([0-9/.-]+)/i,
]) || ""
);
}

function extractMultilineBlock(
text: string,
startLabel: RegExp,
stopLabels: RegExp[]
) {
const lines = text.split("\n");
let collecting = false;
const collected: string[] = [];

for (const rawLine of lines) {
const line = rawLine.trim();

if (!collecting && startLabel.test(line)) {
collecting = true;
const after = line.replace(startLabel, "").trim();
if (after) collected.push(after);
continue;
}

if (collecting) {
if (stopLabels.some((rx) => rx.test(line))) {
break;
}
if (line) collected.push(line);
}
}

return cleanValue(collected.join(" "));
}

export function buildClaimRecord(rawText: string, payerInput?: string): ClaimRecord {
const normalizedText = normalizeWhitespace(rawText);

const patientName = extractPatientName(rawText);
const nameParts = splitName(patientName);

const dob = findValue(rawText, [
/dob[:\s]+([0-9/.-]+)/i,
/date of birth[:\s]+([0-9/.-]+)/i,
]);

const gender = findValue(rawText, [
/gender[:\s]+([A-Za-z]+)/i,
/sex[:\s]+([A-Za-z]+)/i,
]);

const address = findValue(rawText, [/address[:\s]+(.+)/i]);

const memberId = findValue(rawText, [
/member id[:\s]+([A-Za-z0-9-]+)/i,
/insurance id[:\s]+([A-Za-z0-9-]+)/i,
/subscriber id[:\s]+([A-Za-z0-9-]+)/i,
]);

const groupNumber = findValue(rawText, [
/group number[:\s]+([A-Za-z0-9-]+)/i,
/group id[:\s]+([A-Za-z0-9-]+)/i,
]);

const payerName =
safeCapturedValue(payerInput) ||
findValue(rawText, [
/payer[:\s]+([A-Za-z0-9 .&()-]+)/i,
/insurance[:\s]+([A-Za-z0-9 .&()-]+)/i,
]) ||
"";

const payerId = findValue(rawText, [/payer id[:\s]+([A-Za-z0-9-]+)/i]);

const providerName = extractProviderName(rawText);

const npi = findValue(rawText, [/npi[:\s]+([0-9]{10})/i]);

const tin = findValue(rawText, [
/tax id[:\s]+([A-Za-z0-9-]+)/i,
/ein[:\s]+([A-Za-z0-9-]+)/i,
/tin[:\s]+([A-Za-z0-9-]+)/i,
]);

const specialty = findValue(rawText, [/specialty[:\s]+([A-Za-z /-]+)/i]);

const providerAddress = findValue(rawText, [
/provider address[:\s]+(.+)/i,
]);

const dateOfService = findBestDateOfService(rawText);

const placeOfService = findValue(rawText, [
/place of service[:\s]+([A-Za-z0-9 ()-]+)/i,
/location[:\s]+([A-Za-z0-9 ()-]+)/i,
]);

const visitType = findValue(rawText, [
/type of service[:\s]+([A-Za-z0-9 ()-]+)/i,
/visit type[:\s]+([A-Za-z0-9 ()-]+)/i,
]);

const claimNumber = findValue(rawText, [
/claim number[:\s]+([A-Za-z0-9-]+)/i,
/claim id[:\s]+([A-Za-z0-9-]+)/i,
]);

const totalCharge = findValue(rawText, [
/total charge[:\s]+\$?([0-9.,]+)/i,
/billed amount[:\s]+\$?([0-9.,]+)/i,
/total[:\s]+\$([0-9.,]+)/i,
]);

const denialReason =
extractMultilineBlock(
rawText,
/^reason for denial[:\s]*/i,
[/^action required[:\s]*/i, /^status[:\s]*/i]
) || "";

const actionRequired =
extractMultilineBlock(
rawText,
/^action required[:\s]*/i,
[/^status[:\s]*/i]
) || "";

const lower = rawText.toLowerCase();
const medicalNecessityPresent =
lower.includes("medical necessity") ||
lower.includes("clinically indicated") ||
lower.includes("failed conservative treatment") ||
lower.includes("required due to") ||
lower.includes("assessment") ||
lower.includes("plan");

const diagnosisCodes = parseDiagnosisCodes(rawText);
const procedureCodes = parseProcedureLines(rawText);

return {
claimId: claimNumber || `LOCAL-${Date.now()}`,
source: detectSource(rawText),
rawText: normalizedText,

patient: {
fullName: patientName,
firstName: nameParts.firstName,
lastName: nameParts.lastName,
dob,
memberId,
groupNumber,
gender,
address,
},

payer: {
name: payerName,
payerId,
},

provider: {
name: providerName,
npi,
tin,
specialty,
address: providerAddress,
},

encounter: {
dateOfService,
placeOfService,
visitType,
claimNumber,
},

diagnosisCodes,
procedureCodes,
totalCharge,

documentation: {
medicalNecessityPresent,
denialReason,
actionRequired,
cleanedNarrative: normalizedText,
},
};
}
