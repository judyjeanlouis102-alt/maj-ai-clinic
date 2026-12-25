import { createHash } from "node:crypto";
import type { RuleClaim, PaymentEvidence } from "./payer-rules";
type Json = Record<string, unknown>;
const rec = (x: unknown): Json => x && typeof x === "object" && !Array.isArray(x) ? x as Json : {};
const str = (x: unknown): x is string => typeof x === "string";
const strings = (x: unknown): x is string[] => Array.isArray(x) && x.every(str);
function canonical(value: unknown): string {
 if(value===null||typeof value!=="object")return JSON.stringify(value) ?? "null";
 if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
 return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(rec(value)[k])).join(",")+"}";
}
export function claimFingerprint(payload:unknown):string {return createHash("sha256").update(canonical(payload)).digest("hex");}
/** Convert only the already-reviewed CMS-1500 JSON; preserve codes and modifiers. */
export function toRuleClaim(payload:unknown):RuleClaim {
 const p=rec(payload), payer=rec(p.payer), encounter=rec(p.encounter), lines=p.serviceLines;
 if(!Array.isArray(lines)||!lines.length||lines.length>50||!str(payer.id)||!str(encounter.primaryDiagnosisCode))throw new Error("Invalid professional claim.");
 const primary=encounter.primaryDiagnosisCode;
 return {payerId:payer.id,primaryDiagnosis:primary,lines:(lines as unknown[]).map(raw=>{
  const l=rec(raw), procedure=rec(l.procedureCode), dates=rec(l.datesOfService), auths=l.priorAuthorizations;
  if(auths!==undefined&&(!Array.isArray(auths)||auths.length>1))throw new Error("Multiple authorizations require separate review.");
  const charge=l.lineItemChargeAmount;
  if(!str(charge)||!/^\d{1,10}(?:\.\d{1,2})?$/.test(charge)||!str(l.units)||!/^\d{1,5}(?:\.\d{1,3})?$/.test(l.units))throw new Error("Invalid service amount or units.");
  const [whole,fraction=""]=charge.split(".");
  if(!str(procedure.code)||!strings(l.diagnosisCodes)||!str(dates.start)||(dates.end!==undefined&&!str(dates.end))||(procedure.modifiers!==undefined&&!strings(procedure.modifiers)))throw new Error("Actual diagnoses, procedure, modifiers and dates required.");
  const auth=rec(Array.isArray(auths)?auths[0]:undefined).priorAuthorizationNumber??rec(encounter.referenceNumbers).priorAuthorization;
  if(auth!==undefined&&!str(auth))throw new Error("Invalid authorization reference.");
  return {code:procedure.code,diagnoses:l.diagnosisCodes,modifiers:strings(procedure.modifiers)?procedure.modifiers:[],date:dates.start,endDate:str(dates.end)?dates.end:undefined,units:Number(l.units),chargeCents:Number(whole)*100+Number(fraction.padEnd(2,"0")),authRef:str(auth)?auth:undefined};
 })};
}
/** Returns candidate plan name only; never equates a marketing name with plan ID, active coverage or scope. */
export function extractUniquePlanCandidate(response:unknown):{status:"CANDIDATE"|"REVIEW_REQUIRED";name:string|null} {
 const r=rec(response), plans=r.plans;
 const name=Array.isArray(plans)&&plans.length===1?rec(plans[0]).name:null;
 if(!str(name)||!name.trim())return {status:"REVIEW_REQUIRED",name:null};
 return {status:"CANDIDATE",name};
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
 const data:unknown=await response.json();
 const p=rec(rec(data).payer), tx=rec(p.transactionSupport).professionalClaimSubmission;
 return {verified:p?.stediId===stediId&&Array.isArray(p.coverageTypes)&&p.coverageTypes.includes("medical")&&str(tx)&&["SUPPORTED","ENROLLMENT_REQUIRED"].includes(tx),transactionSupport:typeof tx==="string"?tx:null};
}
