/** Administrative refill review only. No dosage selection, prescribing or dispensing. */
export const refillSources=["Patient request","Pharmacy request","Encounter"] as const;
export const reviewChecks=["Verify patient identity and existing medication order","Review allergies, interactions and contraindications in the current chart","Review required monitoring and follow-up","Confirm requested pharmacy and prescriber authority"] as const;
export type RefillSource=typeof refillSources[number];
export const refillStatuses=["Requested","In review","Follow-up required","Ready for prescriber handoff","Not approved","Closed"] as const;
export type RefillStatus=typeof refillStatuses[number];
export const refillReasons=["Routine renewal request","No refills remaining","Pharmacy requested renewal","Patient requested follow-up"] as const;
export type RefillReason=typeof refillReasons[number];
export const decisionReasons=["Review started","Clinician review complete","Needs updated visit or monitoring","Medication reconciliation needed","Pharmacy needs clarification","Not appropriate for renewal","Request withdrawn","Handoff closed in practice workflow"] as const;
export type DecisionReason=typeof decisionReasons[number];
export function permittedRefillTransition(from:RefillStatus,to:RefillStatus,checksComplete:boolean,reason:DecisionReason){
 if(from==="Requested")return to==="In review"&&reason==="Review started" || to==="Closed"&&reason==="Request withdrawn";
 if(from==="In review"){
  if(to==="Ready for prescriber handoff")return checksComplete&&reason==="Clinician review complete";
  if(to==="Follow-up required")return (["Needs updated visit or monitoring","Medication reconciliation needed","Pharmacy needs clarification"] as string[]).includes(reason);
  if(to==="Not approved")return reason==="Not appropriate for renewal";
  return to==="Closed"&&reason==="Request withdrawn";
 }
 if(from==="Follow-up required")return to==="In review"&&reason==="Review started"||to==="Closed"&&reason==="Request withdrawn";
 return from==="Ready for prescriber handoff"&&to==="Closed"&&reason==="Handoff closed in practice workflow";
}
export function isOpenRefill(status:RefillStatus){return status!=="Not approved"&&status!=="Closed";}
export const sampleMedications=[
 {id:"MED-001",patient:"PAT-001",visit:"VIS-001",name:"Lisinopril",strength:"10 mg tablet",directions:"Existing chart directions — verify"},
 {id:"MED-002",patient:"PAT-001",visit:"VIS-001",name:"Atorvastatin",strength:"20 mg tablet",directions:"Existing chart directions — verify"},
 {id:"MED-003",patient:"PAT-002",visit:"VIS-002",name:"Metformin",strength:"500 mg tablet",directions:"Existing chart directions — verify"},
 {id:"MED-004",patient:"PAT-003",visit:"VIS-003",name:"Amlodipine",strength:"5 mg tablet",directions:"Existing chart directions — verify"},
 {id:"MED-005",patient:"PAT-003",visit:"VIS-003",name:"Omeprazole",strength:"20 mg capsule",directions:"Existing chart directions — verify"},
 {id:"MED-006",patient:"PAT-004",visit:"VIS-004",name:"Levothyroxine",strength:"50 mcg tablet",directions:"Existing chart directions — verify"},
] as const;
export const samplePharmacies=["Sample Community Pharmacy","Sample Central Pharmacy","Sample Mail-order Pharmacy"] as const;
export type SampleMedication=typeof sampleMedications[number];
export type SampleRefill={
 id:string; medicationId:string; pharmacy:string; source:RefillSource; reason:RefillReason; status:RefillStatus; createdAt:string;
 history:{status:RefillStatus;at:string;reason:string}[];
};
export function initialRefills():SampleRefill[]{
 const at="2026-12-25T14:00:00Z";
 return [
 {id:"RX-001",medicationId:"MED-001",pharmacy:samplePharmacies[0],source:"Patient request",reason:"No refills remaining",status:"Requested",createdAt:at,history:[{status:"Requested",at,reason:"Request received"}]},
 {id:"RX-002",medicationId:"MED-003",pharmacy:samplePharmacies[1],source:"Pharmacy request",reason:"Pharmacy requested renewal",status:"Follow-up required",createdAt:at,history:[{status:"Requested",at,reason:"Request received"},{status:"In review",at,reason:"Review started"},{status:"Follow-up required",at,reason:"Needs updated visit or monitoring"}]},
 ];
}
export function createSampleRefill(rows:SampleRefill[],input:{medicationId:string;pharmacy:string;source:RefillSource;reason:RefillReason},at:string){
 const med=sampleMedications.find(m=>m.id===input.medicationId);
 if(!med||!samplePharmacies.includes(input.pharmacy as typeof samplePharmacies[number])||!refillSources.includes(input.source)||!refillReasons.includes(input.reason))return {error:"Select an existing fictional medication, pharmacy, source and reason."} as const;
 if(rows.some(r=>r.medicationId===med.id&&isOpenRefill(r.status)))return {error:"An open request already exists for this fictional medication. Review the existing request."} as const;
 const id="RX-"+String(Math.max(0,...rows.map(r=>Number(r.id.slice(3))||0))+1).padStart(3,"0");
 const row:SampleRefill={id,...input,status:"Requested",createdAt:at,history:[{status:"Requested",at,reason:"Request received"}]};
 return {row,rows:[row,...rows]} as const;
}
export function transitionSampleRefill(rows:SampleRefill[],id:string,expected:RefillStatus,to:RefillStatus,checksComplete:boolean,reason:DecisionReason,at:string){
 const row=rows.find(r=>r.id===id);
 if(!row||row.status!==expected||!permittedRefillTransition(row.status,to,checksComplete,reason))return {error:"This transition is not permitted. Refresh the request and complete the required review."} as const;
 const changed:SampleRefill={...row,status:to,history:[...row.history,{status:to,at,reason:to==="In review"?"Review started":reason}]};
 return {row:changed,rows:rows.map(r=>r.id===id?changed:r)} as const;
}

export function validateRefillCreate(body:Record<string,unknown>){
 if(typeof body.source!=="string"||!(refillSources as readonly string[]).includes(body.source)||typeof body.reason!=="string"||!(refillReasons as readonly string[]).includes(body.reason))return null;
 return {source:body.source,reason:body.reason};
}
export function validateRefillTransition(body:Record<string,unknown>){
 const {expected,to,reason,note,checks}=body;
 if(typeof expected!=="string"||!(refillStatuses as readonly string[]).includes(expected)||typeof to!=="string"||!(refillStatuses as readonly string[]).includes(to)||typeof reason!=="string"||!(decisionReasons as readonly string[]).includes(reason)||typeof note!=="string"||note.trim().length<1||note.length>2000||!Array.isArray(checks)||checks.length!==reviewChecks.length||!checks.every(c=>typeof c==="boolean"))return null;
 const complete=checks.every(c=>c===true);
 if(!permittedRefillTransition(expected as RefillStatus,to as RefillStatus,complete,reason as DecisionReason))return null;
 return {expected,to,reason,note:note.trim(),checks:checks as boolean[]};
}
