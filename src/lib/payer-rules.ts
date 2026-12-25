/** Deterministic, read-only decision support. Never changes a diagnosis, modifier,
 * charge, authorization or claim. Unknown evidence is NOT a pass. No network. */
export type Scope = { payerId: string; planId: string; product: string; region: string; contractId: string };
export type Source = { url: string; version: string; from: string; through: string; reviewedOn: string };
export type Finding = { category: string; severity: "block" | "review" | "info"; message: string; correction: string; source?: string; line?: number };
export type Codebook = { source: Source; complete: boolean; codes: string[] };
export type ServicePolicy = { code: string; diagnoses: string[]; requiredDocs: string[]; authorization: "required" | "not-required"; allowedModifiers: string[]; maxUnitsPerDay: number; source: Source };
export type Pair = { columnOne: string; columnTwo: string; modifierIndicator: 0 | 1; permittedModifiers: string[]; source: Source };
export type RulePack = {
 id: string; mode: "synthetic" | "reviewed"; scope: Scope; from: string; through: string;
 codes: { cpt: Codebook; hcpcs: Codebook; icd10: Codebook; modifiers: Codebook };
 servicePolicies: ServicePolicy[]; bundles: { complete: boolean; source: Source; pairs: Pair[] };
 filing: { type: "days" | "calendar-year"; days?: number; source: Source };
 appeal: { type: "received-days"; days: number; source: Source };
};
export type RuleLine = { code: string; diagnoses: string[]; modifiers: string[]; date: string; endDate?: string; units: number; chargeCents: number; authRef?: string };
export type RuleClaim = { payerId: string; primaryDiagnosis?: string; lines: RuleLine[] };
export type LineEvidence = {
 index: number; docs: string[]; necessity: "verified" | "not-supported" | "unknown";
 modifierJustifications: string[]; auth?: { reference: string; state: "approved" | "denied" | "pending"; code: string; from: string; through: string; units: number };
};
export type ClaimEvidence = {
 mode: "synthetic" | "reviewed"; scope: Scope; directoryPayerId: string; eligibilityPayerId: string;
 exactPlanVerified: boolean; activeCoverage: boolean; coverageFrom: string; coverageThrough: string;
 checkedOn: string; validThrough: string; reference: string; eligibilityReference?: string; verifiedPlanName?: string; lines: LineEvidence[]; sameDayHistoryVerified: boolean; otherSameDayServicesPresent: boolean;
};
export type PaymentEvidence = { mode: "synthetic" | "reviewed"; exactClaimMatched: boolean; finalAdjudication: boolean; expectedPayerCents: number; actualPayerCents: number; contractReference: string; remittanceReference: string; bankVerified: boolean; hasUnresolvedAdjustments: boolean };
export type DenialEvidence = { mode: "synthetic" | "reviewed"; exactClaimMatched: boolean; denialCode: string; reason: string; noticeReceived: string; sourceReference: string; appealable: boolean; evidenceReferences: string[] };
const DAY = 86400000;
const scopes = ["payerId","planId","product","region","contractId"] as const;
const str = (x: unknown): x is string => typeof x === "string" && x.trim().length > 0;
export function validDate(s: unknown): s is string {
 if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
 const d = new Date(s + "T00:00:00Z"); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
const dateMs = (s: string) => Date.parse(s+"T00:00:00Z");
const iso = (n: number) => new Date(n).toISOString().slice(0,10);
const normDiagnosis = (s: string) => s.replace(".", "").toUpperCase();
const validScope = (s: Scope | undefined) => !!s && scopes.every(k=>str(s[k]));
export function exactScope(a: Scope | undefined, b: Scope | undefined): boolean {
 return validScope(a) && validScope(b) && scopes.every(k=>a![k] === b![k]);
}
function applicable(s: Source | undefined, date: string, today: string): boolean {
 return !!(s && /^https:\/\//.test(s.url) && str(s.version) && validDate(s.from) && validDate(s.through) &&
 validDate(s.reviewedOn) && s.reviewedOn <= today && date >= s.from && date <= s.through);
}
function addDays(date: string, days: number): string { return iso(dateMs(date)+days*DAY); }
function oneYear(date: string): string {
 // For Feb 29 use Feb 28 conservatively; reviewer verifies unusual dates/exceptions.
 const year = Number(date.slice(0,4))+1; const candidate = String(year)+date.slice(4);
 return validDate(candidate) ? candidate : String(year)+"-02-28";
}
function cents(x: unknown): x is number { return typeof x === "number" && Number.isSafeInteger(x) && x >= 0; }
const codeFormat=(s:string)=> /^(?:\d{5}|[A-Z]\d{4}|\d{4}[FTU])$/.test(s);
const diagnosisFormat=(s:string)=>/^[A-Z][0-9][A-Z0-9]{1,5}$/.test(normDiagnosis(s));
const modifierFormat=(s:string)=>/^[A-Z0-9]{2}$/.test(s);
export function evaluateClaim(claim: RuleClaim, evidence: ClaimEvidence | null, pack: RulePack | null, today: string, mode: "synthetic" | "reviewed") {
 const findings: Finding[] = [];
 const push=(category:string,severity:Finding["severity"],message:string,correction:string,source?:string,line?:number)=>findings.push({category,severity,message,correction,...(source?{source}:{}),...(line!==undefined?{line}:{})});
 const review=(category:string,message:string,correction:string,line?:number)=>push(category,"review",message,correction,undefined,line);
 const result=()=>({ mode, packId:pack?.id??null, exactPlan:identity, status:findings.some(f=>f.severity==="block")?"BLOCKED":findings.some(f=>f.severity==="review")?"REVIEW_REQUIRED":"RULE_CHECKS_PASSED", findings, guarantee:false, note:"Rule checks are not payer adjudication or a guarantee of payment." });
 let identity=false;
 if (!validDate(today) || !Array.isArray(claim.lines) || claim.lines.length<1 || claim.lines.length>50) {push("claim","block","Invalid evaluation date or service line count.","Provide valid date and 1–50 documented services.");return result();}
 identity=!!(evidence && evidence.mode===mode && validScope(evidence.scope) && evidence.exactPlanVerified===true &&
 evidence.directoryPayerId===claim.payerId && evidence.eligibilityPayerId===claim.payerId && evidence.scope.payerId===claim.payerId &&
 str(evidence.reference) && validDate(evidence.checkedOn) && validDate(evidence.validThrough) && evidence.checkedOn<=today && today<=evidence.validThrough);
 if (!identity) review("payer-plan","Exact payer, product, plan, region and provider contract not established.","Match the payer directory ID and verified eligibility/plan documents; never infer from insurer name.");
 else push("payer-plan","info","Exact payer and plan evidence matched.","Confirm this evidence is from the correct member and service dates.");
 if(!evidence||evidence.sameDayHistoryVerified!==true||evidence.otherSameDayServicesPresent!==false) review("same-day-history","Other same-day services have not been ruled out.","Review the complete same-day billing history; cross-claim edits and coordination must be checked by a professional.");
 if (!evidence || evidence.activeCoverage!==true) review("eligibility","Active service-date coverage not established.","Verify eligibility and coordination of benefits.");
 const packUsable=!!(identity&&pack&&pack.mode===mode&&str(pack.id)&&exactScope(pack.scope,evidence!.scope)&&validDate(pack.from)&&validDate(pack.through));
 if (!packUsable) review("policy","No exact, reviewed policy pack for this plan and contract.","Load approved date-versioned codes, edits, payer policies and contract rules. Do not substitute another plan.");
 const daily=new Map<string,{line:RuleLine;index:number;units:number}>();
 const deadlines:string[]=[];
 for (let i=0;i<claim.lines.length;i++) {
  const l=claim.lines[i];
  if (!l || typeof l.code!=="string" || !codeFormat(l.code) || !Array.isArray(l.diagnoses) || !l.diagnoses.length || !l.diagnoses.every(d=>typeof d==="string"&&diagnosisFormat(d)) ||
      !Array.isArray(l.modifiers) || l.modifiers.length>4 || !l.modifiers.every(m=>typeof m==="string"&&modifierFormat(m)) || new Set(l.modifiers).size!==l.modifiers.length ||
      !validDate(l.date)||l.date>today||(l.endDate!==undefined&&(!validDate(l.endDate)||l.endDate<l.date||l.endDate>today))||
      !Number.isFinite(l.units)||l.units<=0||l.units>10000||!cents(l.chargeCents)||l.chargeCents===0) {
   push("format","block","Malformed code, diagnosis, modifier, service date, units or amount.","Compare with the signed clinical record and claim; correct only factual errors.",undefined,i);continue;
  }
  if(l.endDate&&l.endDate!==l.date) review("service-span","Multi-date service line needs distinct service-day evidence.","Have a biller review date spans, units and edits before submission.",i);
  const key=l.date+"|"+l.code;
  const prior=daily.get(key);
  if(prior){prior.units+=l.units; review("duplicate","Repeated procedure on the same date; total units combined for review.","Check distinct services and supporting documentation; never split lines to bypass edits.",i);}
  else daily.set(key,{line:l,index:i,units:l.units});
  if(!evidence||!validDate(evidence.coverageFrom)||!validDate(evidence.coverageThrough)||l.date<evidence.coverageFrom||(l.endDate||l.date)>evidence.coverageThrough)
   review("eligibility","Eligibility evidence does not cover the service date(s).","Obtain the plan's actual service-date eligibility response.",i);
  if(!packUsable||!pack||l.date<pack.from||(l.endDate||l.date)>pack.through) {review("policy","No applicable policy version for this date.","Load the policy effective on the service date.",i);continue;}
  const checkBook=(book:Codebook|undefined,codes:string[],category:string,normalize=(x:string)=>x)=>{
   if(!book||!applicable(book.source,l.date,today)||!book.complete||!Array.isArray(book.codes)) {review(category,"Verified complete code set unavailable for service date.","Load a licensed or official versioned code set; syntax alone is insufficient.",i);return;}
   const set=new Set(book.codes.map(normalize));
   for(const code of codes) if(!set.has(normalize(code)))push(category,"block",code+" not found in the applicable code set.","Verify the documented service/code with the coding professional; never substitute for payment.",book.source.url,i);
  };
  checkBook(/^[A-Z]\d{4}$/.test(l.code)?pack.codes?.hcpcs:pack.codes?.cpt,[l.code],"procedure-code");
  checkBook(pack.codes?.icd10,[...l.diagnoses,...(claim.primaryDiagnosis?[claim.primaryDiagnosis]:[])],"diagnosis-code",normDiagnosis);
  if(l.modifiers.length)checkBook(pack.codes?.modifiers,l.modifiers,"modifier");
  const policies=(pack.servicePolicies??[]).filter(p=>p.code===l.code&&applicable(p.source,l.date,today));
  const lineMatches=(evidence?.lines??[]).filter(e=>e.index===i);
  const le=lineMatches.length===1?lineMatches[0]:null;
  if(policies.length!==1) review("medical-necessity","No unique applicable service policy for this procedure.","Review the plan-specific medical policy, indication, and any applicable NCD/LCD.",i);
  else {
   const p=policies[0];
   if(!Array.isArray(p.diagnoses)||!p.diagnoses.length) review("medical-necessity","Diagnosis-based criteria are not captured.","Review the actual policy; a code alone cannot establish medical necessity.",i);
   else if(!l.diagnoses.some(d=>p.diagnoses.map(normDiagnosis).includes(normDiagnosis(d))))push("medical-necessity","block","Diagnosis does not match the captured policy criteria.","Review the real clinical indication and policy exceptions; do not invent a diagnosis.",p.source.url,i);
   if(le?.necessity!=="verified") push("medical-necessity",le?.necessity==="not-supported"?"block":"review","Clinical necessity criteria not independently verified.","Obtain and review signed clinical documentation against the actual policy.",p.source.url,i);
   for(const doc of p.requiredDocs??[])if(!le?.docs?.includes(doc))push("documentation","block","Missing verified documentation: "+doc,"Obtain the actual document and have it reviewed.",p.source.url,i);
   if(!Array.isArray(p.requiredDocs)) review("documentation","Required documents not configured.","Confirm the policy documentation requirements.",i);
   if(!Array.isArray(p.allowedModifiers))review("modifier","Plan-specific modifier list not configured.","Review current modifier guidance.",i);
   else for(const m of l.modifiers)if(!p.allowedModifiers.includes(m))push("modifier","block","Modifier "+m+" is not in this verified service policy.","Review coding guidance; do not add or remove modifiers to increase payment.",p.source.url,i);
   for(const m of l.modifiers)if(!le?.modifierJustifications?.includes(m))review("modifier","Modifier "+m+" lacks clinical justification evidence.","Obtain supporting documentation; do not automatically modify the claim.",i);
   if(p.authorization==="required"){
    const a=le?.auth;
    if(!a||a.state!=="approved"||!str(l.authRef)||a.reference!==l.authRef||a.code!==l.code||!validDate(a.from)||!validDate(a.through)||a.from>l.date||a.through<(l.endDate||l.date)||!Number.isFinite(a.units)||a.units<l.units)
     push("authorization","block","Required authorization missing, unapproved, mismatched or insufficient.","Verify the actual payer authorization for the member, procedure, dates and units; no invented authorization number.",p.source.url,i);
   }else if(p.authorization!=="not-required")review("authorization","Prior authorization requirement unknown.","Check the precise plan policy and payer response.",i);
  }
  const f=pack.filing;
  if(!f||!applicable(f.source,l.date,today)||(f.type!=="calendar-year"&&!(f.type==="days"&&Number.isInteger(f.days)&&f.days!>0&&f.days!<=1095)))review("filing","Timely filing limit not verified.","Check the contract and payer's filing rules and any permitted exceptions.",i);
  else{
   const deadline=f.type==="calendar-year"?oneYear(l.date):addDays(l.date,f.days!);deadlines.push(deadline);
   if(today>deadline)push("filing","block","Ordinary filing deadline appears passed: "+deadline,"Verify payer receipt and documented exceptions; route to specialist rather than resubmit blindly.",f.source.url,i);
   else if(today===deadline)push("filing","review","Ordinary filing deadline is today: "+deadline,"Verify receipt requirements and expedite authorized review.",f.source.url,i);
   else if(dateMs(deadline)-dateMs(today)<=7*DAY)push("filing","review","Ordinary filing deadline within 7 days: "+deadline,"Escalate to the biller; confirm payer receipt criteria.",f.source.url,i);
   else push("filing","info","Ordinary filing deadline: "+deadline,"Filing calculation is not proof of receipt or an exception determination.",f.source.url,i);
  }
 }
 if(packUsable&&pack){
  for(const {line:l,index,units} of daily.values()){
   if(l.date<pack.from||l.date>pack.through)continue;
   const matches=(pack.servicePolicies??[]).filter(p=>p.code===l.code&&applicable(p.source,l.date,today));
   if(matches.length===1&&Number.isFinite(matches[0].maxUnitsPerDay)&&matches[0].maxUnitsPerDay>0){
    if(units>matches[0].maxUnitsPerDay)push("units","review","Daily aggregate units exceed the reviewed limit.","Check all same-day services, the edit indicator and documented exceptions; never split units.",matches[0].source.url,index);
   } else review("units","Applicable unit limit not verified.","Consult payer-specific limits and same-day services.",index);
   const b=pack.bundles;
   if(!b?.complete||!applicable(b.source,l.date,today)||!Array.isArray(b.pairs)){review("bundling","Complete date-specific bundling edits unavailable.","Load the correct practitioner PTP edits and payer-specific exceptions.",index);continue;}
   for(const p of b.pairs.filter(p=>p.columnTwo===l.code)){
    if(!applicable(p.source,l.date,today)){review("bundling","Applicable pair source is missing or out of date.","Confirm the edit effective on the service date.",index);continue;}
    if(!daily.has(l.date+"|"+p.columnOne))continue;
    const related=claim.lines.map((line,i)=>({line,i})).filter(x=>x.line.code===p.columnTwo&&x.line.date===l.date);
    for(const item of related) {
     const ev=evidence?.lines?.find(e=>e.index===item.i);
     const supported=item.line.modifiers.some(m=>p.permittedModifiers?.includes(m)&&ev?.modifierJustifications?.includes(m));
     if(p.modifierIndicator===0)push("bundling","block","Same-day bundled procedure pair; indicator 0 prohibits modifier override.","Review documented procedures; do not unbundle or append a modifier.",p.source.url,item.i);
     else if(p.modifierIndicator===1)push("bundling","review",supported?"Potentially permitted bypass; clinical review still required.":"Bundle edit lacks a supported modifier and documented exception.","Review the applicable modifier and clinical circumstances. No automatic bypass.",p.source.url,item.i);
     else review("bundling","Unknown edit indicator.","Verify active edit version.",item.i);
    }
   }
  }
 }
 return {...result(), earliestOrdinaryFilingDeadline:deadlines.sort()[0]??null, denialRisk: findings.some(f=>f.severity==="block")?"HIGH_RISK":findings.some(f=>f.severity==="review")?"UNRESOLVED":"NO_FLAGS_IN_LOADED_RULES"};
}
export function assessPayment(e:PaymentEvidence|null,mode: "synthetic"|"reviewed") {
 if(!e||e.mode!==mode||!e.exactClaimMatched||!e.finalAdjudication||e.hasUnresolvedAdjustments!==false||!str(e.contractReference)||!str(e.remittanceReference)||!cents(e.expectedPayerCents)||!cents(e.actualPayerCents))
  return {status:"REVIEW_REQUIRED",varianceCents:null,bankVerified:false,note:"Need the exact final remittance and verified contract-expected payer amount after patient responsibility and adjustments. Billed charges are not expected payment."};
 const variance=e.expectedPayerCents-e.actualPayerCents;
 return {status:variance>0?"POTENTIAL_UNDERPAYMENT":variance<0?"POTENTIAL_OVERPAYMENT":"MATCHED_EXPECTATION",varianceCents:variance,bankVerified:e.bankVerified===true,note:"Review contract terms and adjustment codes; an ERA alone does not establish cash settlement."};
}
export function prepareAppeal(e:DenialEvidence|null,pack:RulePack|null,scope:Scope|null,today:string,mode:"synthetic"|"reviewed") {
 if(!e||e.mode!==mode||!e.exactClaimMatched||!e.appealable||!str(e.sourceReference)||!str(e.denialCode)||!str(e.reason)||!validDate(today)||!validDate(e.noticeReceived)||e.noticeReceived>today||!Array.isArray(e.evidenceReferences))
  return {status:"REVIEW_REQUIRED",deadline:null,draft:null,note:"Verify actual denial, notice receipt, correct remedy and appealability. No appeal sent."};
 const a=pack?.appeal;
 const verified=!!(pack&&pack.mode===mode&&exactScope(pack.scope,scope??undefined)&&validDate(pack.from)&&validDate(pack.through)&&e.noticeReceived>=pack.from&&e.noticeReceived<=pack.through&&a&&applicable(a.source,e.noticeReceived,today)&&a.type==="received-days"&&Number.isInteger(a.days)&&a.days>0&&a.days<=1095);
 const deadline=verified?addDays(e.noticeReceived,a!.days):null;
 const draft=["DRAFT — PROFESSIONAL REVIEW REQUIRED; DO NOT SEND","To: [verified payer appeals address or portal]","Re: [verified claim reference and member identifiers via secure workflow]","Denial: "+e.denialCode+" — "+e.reason,"Notice received: "+e.noticeReceived,"Ordinary deadline: "+(deadline??"[verify applicable deadline]"),"Request: [identify precise decision and appropriate remedy]","Clinical/contractual basis: [reviewer inserts documented facts and exact policy; no unverified assertions]","Supporting documents: "+(e.evidenceReferences.filter(str).join("; ")||"[obtain evidence]"),"Authorized representative: [reviewer verifies authority and signs]"].join("\n");
 return {status:deadline&&deadline>=today&&e.evidenceReferences.length?"DRAFT_FOR_REVIEW":"REVIEW_REQUIRED",deadline,draft,note:"No appeal has been submitted. Verify exceptions, recipient, authority, and all facts."};
}

// Compatibility for older narrative intake screens. They do not have verified
// plan, service-date, or licensed policy evidence and must never infer coverage.
// Real, scoped evaluation is exclusively evaluateClaim(..., "reviewed").
export type PayerRuleResult = {
  payerKey: string;
  issues: {severity: "BLOCKER" | "WARNING"; title: string; message: string}[];
  notes: string[];
};
export function evaluatePayerRules(legacyClaim: unknown): PayerRuleResult {
  // Legacy narrative is deliberately not accepted as verified policy evidence.
  void legacyClaim;
  return {
    payerKey: "UNVERIFIED_PLAN",
    issues: [{
      severity:"BLOCKER",
      title:"Reviewed exact payer/plan evidence required",
      message:"Narrative intake cannot establish payer identity, coding or medical necessity. Use the guarded billing workspace with verified evidence."
    }],
    notes:["No payer-specific policy was evaluated. No submission or reimbursement determination is authorized."]
  };
}
