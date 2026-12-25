import { createHash } from "node:crypto";
import type { ClaimEvidence, RuleClaim, PaymentEvidence } from "./payer-rules";
type Json = Record<string, any>;
function canonical(value: any): string {
 if(value===null||typeof value!=="object")return JSON.stringify(value);
 if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
 return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
}
export function claimFingerprint(payload:unknown):string {return createHash("sha256").update(canonical(payload)).digest("hex");}
/** Convert only the already-reviewed CMS-1500 JSON; preserve codes and modifiers. */
export function toRuleClaim(payload:Json):RuleClaim {
 const lines=payload.serviceLines;
 if(!Array.isArray(lines)||!lines.length||lines.length>50||typeof payload.payer?.id!=="string")throw new Error("Invalid professional claim.");
 return {payerId:payload.payer.id,primaryDiagnosis:payload.encounter?.primaryDiagnosisCode,lines:lines.map(l=>{
  const auths=l.priorAuthorizations;
  if(auths!==undefined&&(!Array.isArray(auths)||auths.length>1))throw new Error("Multiple authorizations require separate review.");
  const charge=l.lineItemChargeAmount;
  if(typeof charge!=="string"||!/^\d{1,10}(?:\.\d{1,2})?$/.test(charge)||typeof l.units!=="string"||!/^\d{1,5}(?:\.\d{1,3})?$/.test(l.units))throw new Error("Invalid service amount or units.");
  const [whole,fraction=""]=charge.split(".");
  const primary=payload.encounter?.primaryDiagnosisCode;
  if(typeof primary!=="string"||!Array.isArray(l.diagnosisCodes))throw new Error("Actual diagnoses required.");
  return {code:l.procedureCode?.code,diagnoses:l.diagnosisCodes,modifiers:l.procedureCode?.modifiers??[],date:l.datesOfService?.start,endDate:l.datesOfService?.end,units:Number(l.units),chargeCents:Number(whole)*100+Number(fraction.padEnd(2,"0")),authRef:auths?.[0]?.priorAuthorizationNumber??payload.encounter?.referenceNumbers?.priorAuthorization};
 })};
}
/** Returns candidate plan name only; never equates a marketing name with plan ID, active coverage or scope. */
export function extractUniquePlanCandidate(response:unknown):{status:"CANDIDATE"|"REVIEW_REQUIRED";name:string|null} {
 const r=response as Json;
 if(!r||!Array.isArray(r.plans)||r.plans.length!==1||typeof r.plans[0]?.name!=="string"||!r.plans[0].name.trim())return {status:"REVIEW_REQUIRED",name:null};
 return {status:"CANDIDATE",name:r.plans[0].name};
}
/** Vendor validator does not send the claim to payer. The official response is {} on pass.
 * Even HTTP 200 may contain errors; never expose raw errors (could contain patient data). */
export async function validateWithStedi(key:string,payload:Json,request:typeof fetch=fetch) {
 if(!key)throw new Error("Vendor key missing.");
 const response=await request("https://claims.us.stedi.com/2025-03-07/professional-claim-submissions/validate",{method:"POST",headers:{Authorization:key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(payload),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000)});
 if(response.status!==200)throw new Error("Vendor validation unavailable.");
 const data:unknown=await response.json();
 if(!data||typeof data!=="object"||Array.isArray(data))throw new Error("Unexpected validation response.");
 const obj=data as Json;
 if(Object.keys(obj).length===0)return {passed:true,errorCount:0};
 if(Object.keys(obj).every(k=>k==="errors")&&Array.isArray(obj.errors))return {passed:obj.errors.length===0,errorCount:obj.errors.length};
 throw new Error("Unexpected validation response.");
}
/** Compare only authoritative matching remittance and separately reviewed expectation. */
export function paymentFromRecordedEra(expected:PaymentEvidence,era:Json):PaymentEvidence|null {
 if(expected.mode!=="reviewed"||expected.remittanceReference!==era.transaction_id||expected.actualPayerCents!==Number(era.paid_cents)||!["1","2","3","19","20","21"].includes(String(era.claim_status_code)))return null;
 return {...expected,actualPayerCents:Number(era.paid_cents),bankVerified:era.bank_receipt_verified===true};
}
/** Canonical Stedi ID only; aliases and insurer family names are not enough for routing. */
export async function verifyPayerDirectory(key:string,stediId:string,request:typeof fetch=fetch){
 if(!key||!/^[A-Z]{5}$/.test(stediId))return {verified:false,transactionSupport:null};
 const response=await request("https://payers.us.stedi.com/2024-04-01/payer/"+stediId,{headers:{Authorization:key,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error("Payer directory unavailable.");
 const data=await response.json();
 const p=data?.payer, tx=p?.transactionSupport?.professionalClaimSubmission;
 return {verified:p?.stediId===stediId&&Array.isArray(p.coverageTypes)&&p.coverageTypes.includes("medical")&&["SUPPORTED","ENROLLMENT_REQUIRED"].includes(tx),transactionSupport:typeof tx==="string"?tx:null};
}
