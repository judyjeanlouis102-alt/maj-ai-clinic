import type { RulePack, ClaimEvidence, RuleClaim, PaymentEvidence, DenialEvidence, Source } from "./payer-rules";
export const DEMO_DATE = "2026-12-25";
const scope={payerId:"DEMO01",planId:"DEMO-PLAN-01",product:"SYNTHETIC",region:"DEMO",contractId:"DEMO-CONTRACT"};
// All data and policy values below are fictional fixtures, not the policy of any insurer.
const source:Source={url:"https://example.invalid/synthetic-demo-policy",version:"SYNTHETIC-1",from:"2025-01-01",through:"2027-12-31",reviewedOn:"2026-12-24"};
export function demoScenario(name="clean") {
 const pack:RulePack={id:"SYNTHETIC-1",mode:"synthetic",scope:{...scope},from:source.from,through:source.through,
  codes:{cpt:{source,complete:true,codes:["99213","93000","93010"]},hcpcs:{source,complete:true,codes:["A4550"]},icd10:{source,complete:true,codes:["R0789","I10"]},modifiers:{source,complete:true,codes:["25","59"]}},
  servicePolicies:[
   {code:"99213",diagnoses:["I10","R0789"],requiredDocs:["signed encounter note"],authorization:"not-required",allowedModifiers:["25"],maxUnitsPerDay:1,source},
   {code:"93000",diagnoses:["R0789"],requiredDocs:["signed order","signed report"],authorization:"required",allowedModifiers:[],maxUnitsPerDay:1,source},
   {code:"93010",diagnoses:["R0789"],requiredDocs:["signed report"],authorization:"not-required",allowedModifiers:["59"],maxUnitsPerDay:1,source},
   {code:"A4550",diagnoses:["R0789"],requiredDocs:["signed encounter note"],authorization:"not-required",allowedModifiers:[],maxUnitsPerDay:1,source}],
  bundles:{complete:true,source,pairs:[{columnOne:"93000",columnTwo:"93010",modifierIndicator:0,permittedModifiers:[],source}]},
  filing:{type:"days",days:90,source},appeal:{type:"received-days",days:60,source}};
 const claim:RuleClaim={payerId:scope.payerId,lines:[{code:"99213",diagnoses:["I10"],modifiers:[],date:"2026-12-15",units:1,chargeCents:15000}]};
 const evidence:ClaimEvidence={mode:"synthetic",scope:{...scope},directoryPayerId:scope.payerId,eligibilityPayerId:scope.payerId,exactPlanVerified:true,activeCoverage:true,coverageFrom:"2025-01-01",coverageThrough:"2027-12-31",checkedOn:"2026-12-24",validThrough:"2026-12-31",reference:"SYNTHETIC-MEMBER-PLAN-RESPONSE",sameDayHistoryVerified:true,otherSameDayServicesPresent:false,lines:[{index:0,docs:["signed encounter note"],necessity:"verified",modifierJustifications:[]}]};
 const payment:PaymentEvidence={mode:"synthetic",exactClaimMatched:true,finalAdjudication:true,expectedPayerCents:10400,actualPayerCents:8700,contractReference:"SYNTHETIC-CONTRACT-RATE",remittanceReference:"SYNTHETIC-835",bankVerified:false,hasUnresolvedAdjustments:false};
 const denial:DenialEvidence={mode:"synthetic",exactClaimMatched:true,denialCode:"DEMO-DENIAL",reason:"Illustrative documentation denial (not an actual payer decision)",noticeReceived:"2026-12-20",sourceReference:"SYNTHETIC-NOTICE",appealable:true,evidenceReferences:["Synthetic signed encounter note","Synthetic policy version 1"]};
 if(name==="plan"){evidence.exactPlanVerified=false;evidence.eligibilityPayerId="DEMO02";}
 if(name==="code"){claim.lines[0].code="99999";claim.lines[0].diagnoses=["Z!"];claim.lines[0].modifiers=["XX"];}
 if(name==="authorization"){claim.lines[0]={code:"93000",diagnoses:["R0789"],modifiers:[],date:"2026-12-15",units:1,chargeCents:15000};evidence.lines[0].docs=["signed order"];evidence.lines[0].necessity="unknown";}
 if(name==="filing"){claim.lines[0].date="2026-07-01";}
 if(name==="bundle"){claim.lines=[{code:"93000",diagnoses:["R0789"],modifiers:[],date:"2026-12-15",units:1,chargeCents:15000,authRef:"DEMO-AUTH"},{code:"93010",diagnoses:["R0789"],modifiers:["59"],date:"2026-12-15",units:1,chargeCents:3500}];evidence.lines=[{index:0,docs:["signed order","signed report"],necessity:"verified",modifierJustifications:[],auth:{state:"approved",reference:"DEMO-AUTH",code:"93000",from:"2026-12-01",through:"2026-12-31",units:1}},{index:1,docs:["signed report"],necessity:"verified",modifierJustifications:["59"]}];}
 return {pack,claim,evidence,payment,denial};
}
