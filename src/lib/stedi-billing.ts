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
// Retrieve the actual production Claims Lifecycle API history. A single
// professional submission is the only supported lifecycle here. Resubmissions
// or ambiguous histories must be handled by authorized staff, not auto-matched.
export type ClaimTimelineIdentity = {
  claimId:string; submissionId:string; controlNumber:string; payerId:string; chargeCents:number;
};
type TimelineEvent = {kind:"acknowledgment"; id:string; processedAt:string; status:string; reportedBy:string}
 | {kind:"payment"; id:string; processedAt:string; statusCode:string; paidCents:number; patientResponsibilityCents:number|null; bankReceiptVerified:false}
 | {kind:"submission"; id:string; processedAt:string};
export async function retrieveClaimTimeline(key:string,expected:ClaimTimelineIdentity,request:typeof fetch=fetch) {
  check(nonempty(key) && !key.startsWith("test_"),"A production clearinghouse credential is required.");
  check(CLAIM_ID.test(expected.claimId) && /^sbm_[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(expected.submissionId),"Exact claim and submission IDs required.");
  check(/^[A-Z0-9]{1,38}$/.test(expected.controlNumber) && /^[A-Z]{5}$/.test(expected.payerId) && Number.isSafeInteger(expected.chargeCents) && expected.chargeCents>0,"Exact claim identity and charge required.");
  const url=new URL(CLAIMS+"/claims/"+encodeURIComponent(expected.claimId)+"/timeline");
  url.searchParams.set("pageSize","100");
  const events:TimelineEvent[]=[];
  const seenIds=new Set<string>(),seenTokens=new Set<string>();
  let submissions=0;
  let finished=false;
  const validDateTime=(value:unknown):string=>{
    check(typeof value==="string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(value) && Number.isFinite(Date.parse(value)),"Invalid timeline event date.");
    return value;
  };
  for(let page=0;page<5;page++){
    const data=await jsonRequest(url.toString(),key,{method:"GET"},request);
    check(Array.isArray(data.items)&&data.items.length<=100,"Unexpected claim timeline response.");
    for(const entry of data.items as unknown[]){
      check(obj(entry),"Invalid timeline event.");
      const types=["professionalClaimSubmission","institutionalClaimSubmission","dentalClaimSubmission","claimAcknowledgment","claimPaymentInformation"].filter(name=>Object.hasOwn(entry,name));
      check(types.length===1 && Object.keys(entry).length===1,"Unknown or mixed timeline event. Review manually.");
      const kind=types[0], item=rec(entry[kind]);
      const id=text(item.id);
      const expectedPrefix=kind==="claimAcknowledgment"?"ack":kind==="claimPaymentInformation"?"clp":"sbm";
      check(new RegExp("^"+expectedPrefix+"_[0-7][0-9A-HJKMNP-TV-Z]{25}$").test(id)&&!seenIds.has(id),"Invalid or duplicate timeline event ID.");
      seenIds.add(id);
      const processedAt=validDateTime(item.processedAt);
      if(kind==="professionalClaimSubmission"){
        submissions++;
        check(submissions===1&&id===expected.submissionId&&item.patientControlNumber===expected.controlNumber&&item.stediPayerId===expected.payerId&&moneyCents(item.totalClaimChargeAmount)===expected.chargeCents,"Submission identity or charge mismatch; resubmissions require manual review.");
        events.push({kind:"submission",id,processedAt});
      }else if(kind==="claimAcknowledgment"){
        const status=text(item.status),reportedBy=text(item.reportedBy);
        check(["ACCEPTED","REJECTED","RECEIVED","UNKNOWN"].includes(status)&&["PAYER","CLEARINGHOUSE"].includes(reportedBy),"Unrecognized acknowledgment state. Review manually.");
        events.push({kind:"acknowledgment",id,processedAt,status,reportedBy});
      }else if(kind==="claimPaymentInformation"){
        const statusCode=text(item.statusCode);
        check(/^[A-Z][A-Z0-9_]{0,63}$/.test(statusCode)&&moneyCents(item.totalClaimChargeAmount)===expected.chargeCents,"Unexpected payment event or charge mismatch.");
        events.push({kind:"payment",id,processedAt,statusCode,paidCents:moneyCents(item.claimPaymentAmount),
          patientResponsibilityCents:item.patientResponsibilityAmount==null?null:moneyCents(item.patientResponsibilityAmount),bankReceiptVerified:false});
      }else{
        throw new Error("Non-professional submissions require manual review.");
      }
    }
    if(data.nextPageToken===undefined||data.nextPageToken===null){finished=true;break;}
    const token=data.nextPageToken;
    check(typeof token==="string"&&token.length>0&&token.length<=1024&&!seenTokens.has(token),"Invalid or repeated timeline cursor.");
    seenTokens.add(token);
    url.searchParams.set("pageToken",token);
  }
  check(finished,"Timeline exceeds safe retrieval limit; review manually.");
  check(submissions===1,"Exact recorded submission was not found.");
  return {events,bankReceiptVerified:false as const,notice:"Clearinghouse and payer events are not confirmation of cash settlement. Multiple submissions, reversals and complex adjustments require separate review."};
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
