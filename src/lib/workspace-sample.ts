import { assessPayment, evaluateClaim, prepareAppeal } from "./payer-rules";
import { demoScenario, DEMO_DATE } from "./payer-rules-demo";

export const sampleClaims = [
  {id:"CLM-001", service:"Office visit", scenario:"clean", issue:"Complete record"},
  {id:"CLM-002", service:"Cardiac diagnostic", scenario:"authorization", issue:"Authorization and documentation"},
  {id:"CLM-003", service:"Office visit", scenario:"plan", issue:"Payer plan verification"},
  {id:"CLM-004", service:"Office visit", scenario:"code", issue:"Coding validation"},
  {id:"CLM-005", service:"Office visit", scenario:"filing", issue:"Timely filing"},
  {id:"CLM-006", service:"Cardiac diagnostic", scenario:"bundle", issue:"Procedure bundling"},
] as const;
export type SampleClaimId = typeof sampleClaims[number]["id"];
export const sampleVisits = [
  {id:"VIS-001",time:"09:00",service:"Primary care",method:"Office"},
  {id:"VIS-002",time:"10:30",service:"Follow-up",method:"Office"},
  {id:"VIS-003",time:"13:00",service:"Consultation",method:"Virtual"},
  {id:"VIS-004",time:"15:15",service:"Diagnostics",method:"Office"},
] as const;
export type SampleVisitId = typeof sampleVisits[number]["id"];
export type VisitStatus = "Scheduled"|"Checked in"|"Completed";
export type ClaimStatus = "Unreviewed"|"Needs resolution"|"Checks passed"|"Reviewed";
export const documentationItems = ["Signed encounter note","Procedure order","Clinical findings reviewed","Billing documentation reviewed"] as const;
export type DocumentItem = typeof documentationItems[number];

export function reviewSampleClaim(id: SampleClaimId) {
  const item = sampleClaims.find(c=>c.id===id);
  if(!item) throw new Error("Unknown sample claim.");
  const data = demoScenario(item.scenario);
  return { item, data, result: evaluateClaim(data.claim,data.evidence,data.pack,DEMO_DATE,"synthetic") };
}
export function reviewStatus(id:SampleClaimId): ClaimStatus {
  return reviewSampleClaim(id).result.status==="RULE_CHECKS_PASSED"?"Checks passed":"Needs resolution";
}
export function acknowledgeSampleClaim(id:SampleClaimId,status:ClaimStatus): ClaimStatus {
  // Never acknowledge skipped checks or a blocked claim as reviewed.
  return status==="Checks passed" && reviewStatus(id)==="Checks passed" ? "Reviewed" : status;
}
export function nextSampleVisitStatus(status: VisitStatus): VisitStatus {
  return status==="Scheduled"?"Checked in":status==="Checked in"?"Completed":status;
}
export const samplePayment = () => {
  const data = demoScenario();
  return { evidence:data.payment, result:assessPayment(data.payment,"synthetic"), appeal:prepareAppeal(data.denial,data.pack,data.evidence.scope,DEMO_DATE,"synthetic") };
};
