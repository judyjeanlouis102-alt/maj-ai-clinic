// Server-side transport and validation. Callers must establish clinic membership,
// signed approval, enrollment and vendor agreements BEFORE using production keys.
// Tests inject fetch; no real network transaction is made by the test suite.
const CLAIMS = "https://claims.us.stedi.com/2025-03-07";
const ENROLL = "https://enrollments.us.stedi.com/2024-09-01";
const REPORT = "https://healthcare.us.stedi.com/2024-04-01/change/medicalnetwork/reports/v2";
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLAIM_ID = /^clm_[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
type Json = Record<string, unknown>;
const rec = (x: unknown): Json => obj(x) ? x : {};
const text = (x: unknown): string => typeof x === "string" ? x : "";
export type ClinicBillingIdentity = { stediProviderId: string; npi: string; ein: string };
function check(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
function obj(value: unknown): value is Json { return !!value && typeof value === "object" && !Array.isArray(value); }
function nonempty(value: unknown): value is string { return typeof value === "string" && !!value.trim(); }
function array(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
export function moneyCents(value: unknown): number {
  check(typeof value === "string" && /^-?\d{1,10}(?:\.\d{1,2})?$/.test(value), "Invalid amount.");
  const neg = value.startsWith("-");
  const [whole, decimal = ""] = value.replace("-", "").split(".");
  return (neg ? -1 : 1) * (Number(whole) * 100 + Number(decimal.padEnd(2, "0")));
}
function date(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const t = new Date(value + "T00:00:00Z");
  return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === value;
}
function address(value: unknown) {
  return obj(value) && ["addressLine1","city","postalCode","state"].every(x => nonempty(value[x]));
}
export function checkClinicIdentity(identity: ClinicBillingIdentity) {
  check(UUID.test(identity.stediProviderId), "Verified Stedi provider ID is required.");
  check(/^\d{10}$/.test(identity.npi) && /^\d{9}$/.test(identity.ein), "Verified billing NPI/EIN required.");
}
// Limited to primary, fee-for-service professional claims; no inferred facts.
// Additional/secondary/complex claims require a separately implemented workflow.
export function validateProfessionalClaim(payload: unknown, identity: ClinicBillingIdentity): Json & {billing:Json; payer:Json & {id:string}} {
  checkClinicIdentity(identity);
  check(obj(payload), "Claim JSON must be an object.");
  const p = payload;
  const b = rec(p.billing), provider = rec(b.billingProvider), insured = rec(p.insured);
  const payer = rec(p.payer), encounter = rec(p.encounter), submitter = rec(p.submitter);
  check(p.purpose === "CHARGEABLE", "Only primary fee-for-service claims are supported.");
  check(obj(p.authorization) && p.authorization.providerSignature === "ON_FILE" &&
    ["YES","NO"].includes(text(p.authorization.patientReleasesMedicalInfo)) &&
    ["YES","NO"].includes(text(p.authorization.insuredAuthorizesAssignment)) &&
    nonempty(p.authorization.providerAcceptsAssignment), "Document actual release, assignment and provider signature; never infer.");
  check(obj(p.billing) && rec(provider.identifiers).npi === identity.npi && rec(b.taxId).ein === identity.ein, "Billing NPI or EIN does not match this clinic.");
  check(address(provider?.address) && (nonempty(rec(provider.name).organization) || nonempty(rec(rec(provider.name).person).lastName)), "Billing provider name and address required.");
  check(obj(insured) && insured.paymentResponsibilityLevelCode === "PRIMARY" && nonempty(insured.memberId) &&
    date(insured.dateOfBirth) && address(insured.address) && nonempty(insured.claimFilingIndicator) &&
    nonempty(rec(rec(insured.name).person).firstName) && nonempty(rec(rec(insured.name).person).lastName), "Complete primary subscriber identity and coverage information.");
  check((p.otherInsured === undefined || (Array.isArray(p.otherInsured) && !p.otherInsured.length)) && !p.patient, "Dependent and coordination-of-benefits claims require a separate workflow.");
  check(nonempty(payer.id) && /^[A-Z0-9]{2,20}$/.test(payer.id), "Exact Stedi payer ID required.");
  check(nonempty(encounter.primaryDiagnosisCode) && /^[A-Z][0-9][A-Z0-9]{1,5}$/.test(encounter.primaryDiagnosisCode), "Document actual primary ICD-10 code without decimal.");
  check(!encounter.resubmission, "Corrected and replacement claims require a separate workflow.");
  check(nonempty(rec(submitter.name).organization) && nonempty(rec(submitter.contact).phoneNumber), "Submitter name and contact required.");
  check(Array.isArray(p.serviceLines) && p.serviceLines.length > 0 && p.serviceLines.length <= 50, "Provide 1–50 reviewed service lines.");
  let total = 0;
  for (const line of p.serviceLines as unknown[]) {
    check(obj(line) && /^(?:\d{5}|[A-Z]\d{4}|\d{4}[FTU])$/.test(text(rec(line.procedureCode).code)), "Invalid CPT/HCPCS.");
    const dates = rec(line.datesOfService);
    check(date(dates.start) && (dates.end === undefined || (date(dates.end) && text(dates.end) >= text(dates.start))), "Invalid service date.");
    check(/^\d{2}$/.test(text(line.placeOfService)) && /^[1-9]\d{0,3}(?:\.\d{1,3})?$/.test(text(line.units)), "Place of service and explicit units required.");
    check(Array.isArray(line.diagnosisCodes) && line.diagnosisCodes.length && line.diagnosisCodes.every((c: unknown) => typeof c === "string" && /^[A-Z][0-9][A-Z0-9]{1,5}$/.test(c)), "Service diagnosis codes required.");
    const cents = moneyCents(line.lineItemChargeAmount);
    check(cents > 0, "Positive line charge required.");
    total += cents;
  }
  check(total === moneyCents(b.totalCharge), "Claim total must equal service line total.");
  return {...p, billing:b, payer:{...payer,id:text(payer.id)}};
}
async function jsonRequest(url: string, key: string, options: RequestInit, request: typeof fetch) {
  check(nonempty(key), "Clearinghouse API key not configured.");
  const response = await request(url, { ...options, headers: { Authorization: key, Accept:"application/json", ...options.headers }, cache:"no-store", redirect:"error", signal:AbortSignal.timeout(20000) });
  // Do not log raw vendor error responses, which may contain PHI.
  if (!response.ok) throw new Error("Clearinghouse HTTP " + response.status);
  const data: unknown = await response.json();
  check(obj(data), "Invalid clearinghouse response.");
  return data;
}
export async function verifyEnrollment(key: string, identity: ClinicBillingIdentity, payer: string, transaction: "professionalClaimSubmission" | "claimPayment" | "claimStatus" | "eligibilityCheck", request: typeof fetch = fetch) {
  checkClinicIdentity(identity);
  check(/^[A-Z0-9]{2,20}$/.test(payer), "Exact Stedi payer ID required.");
  const url = new URL(ENROLL + "/enrollments");
  url.searchParams.set("providerIds", identity.stediProviderId);
  url.searchParams.set("payerIds", payer);
  url.searchParams.set("transactions", transaction);
  url.searchParams.set("status", "LIVE");
  url.searchParams.set("pageSize","100");
  // Exact match on the response, not merely the query or insurer family.
  for (let page=0; page<10;page++) {
    const data = await jsonRequest(url.toString(),key,{},request);
    check(Array.isArray(data.items), "Unexpected enrollment response.");
    const record = (data.items as unknown[]).filter(obj).find(x => x.status === "LIVE" &&
      rec(x.provider).id === identity.stediProviderId && rec(x.provider).npi === identity.npi &&
      rec(x.provider).taxId === identity.ein && rec(x.payer).stediPayerId === payer &&
      rec(rec(x.transactions)[transaction]).enroll === true && typeof x.id === "string" && UUID.test(x.id));
    if (record) return { verified:true as const, enrollmentId:record.id, transaction, payerId:payer };
    if (!data.nextPageToken) break;
    check(typeof data.nextPageToken === "string", "Invalid enrollment page token.");
    url.searchParams.set("pageToken", data.nextPageToken);
  }
  return { verified:false as const, transaction, payerId:payer };
}
export async function submitProfessionalClaim(key:string, payload:Json, identity:ClinicBillingIdentity, idempotencyKey:string, request:typeof fetch=fetch) {
  const validated = validateProfessionalClaim(payload,identity);
  check(UUID.test(idempotencyKey), "Persistent idempotency key is required.");
  check(typeof validated.billing.patientControlNumber === "string" && /^[A-Z0-9]{1,38}$/.test(validated.billing.patientControlNumber), "Persistent claim control number is required.");
  const data = await jsonRequest(CLAIMS + "/professional-claim-submissions",key,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":idempotencyKey},body:JSON.stringify(payload)},request);
  check(typeof data.claimId === "string" && CLAIM_ID.test(data.claimId) && typeof data.submissionId === "string" && /^sbm_[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(data.submissionId) && (data.errors === undefined || (Array.isArray(data.errors) && !data.errors.length)),"No verified clearinghouse receipt.");
  return {claimId:data.claimId as string, submissionId:data.submissionId as string, status:"RECEIVED_BY_CLEARINGHOUSE" as const};
}
export async function retrieveClaimStatus(key:string, claimId:string, controlNumber:string, payerId:string, request:typeof fetch=fetch) {
  check(CLAIM_ID.test(claimId), "Invalid clearinghouse claim ID.");
  const data = await jsonRequest(CLAIMS + "/claims/" + encodeURIComponent(claimId),key,{},request);
  check(data.id === claimId && data.patientControlNumber === controlNumber && data.stediPayerId === payerId, "Claim identity mismatch.");
  check(nonempty(data.status), "Missing vendor claim status.");
  return {status:data.status as string, reportedBy:typeof data.statusReportedBy === "string" ? data.statusReportedBy : null, chargeCents:data.totalClaimChargeAmount != null ? moneyCents(data.totalClaimChargeAmount) : null, reportedPaidCents:data.totalClaimPaidAmount != null ? moneyCents(data.totalClaimPaidAmount) : null};
}
export function matchRemittance(report:unknown, transactionId:string, controlNumber:string, chargeCents:number, mode:"test"|"production") {
  check(obj(report) && rec(report.meta).applicationMode === mode && rec(report.meta).transactionId === transactionId,"Wrong remittance mode or transaction.");
  const matches: Json[] = [];
  for (const tx of array(report.transactions)) for (const detail of array(rec(tx).detailInfo)) for (const payment of array(rec(detail).paymentInfo)) {
    const info = rec(rec(payment).claimPaymentInfo);
    if (info.patientControlNumber === controlNumber) matches.push(info);
  }
  check(matches.length === 1,"Remittance must contain exactly one matching control number; manual review required.");
  const item = matches[0];
  check(moneyCents(item.totalClaimChargeAmount) === chargeCents,"Remittance charge mismatch; manual review required.");
  return { transactionId, controlNumber, paidCents:moneyCents(item.claimPaymentAmount), patientResponsibilityCents:item.patientResponsibilityAmount==null?null:moneyCents(item.patientResponsibilityAmount), payerClaimControlNumber:typeof item.payerClaimControlNumber==="string"?item.payerClaimControlNumber:null, claimStatusCode:typeof item.claimStatusCode==="string"?item.claimStatusCode:null, verifiedBankReceipt:false };
}
export async function retrieveRemittance(key:string, transactionId:string, controlNumber:string, chargeCents:number, request:typeof fetch=fetch) {
  check(UUID.test(transactionId),"Invalid 835 transaction ID.");
  const report = await jsonRequest(REPORT + "/" + transactionId + "/835", key, {}, request);
  return matchRemittance(report,transactionId,controlNumber,chargeCents,"production");
}
