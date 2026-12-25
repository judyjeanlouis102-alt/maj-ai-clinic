/** Production 270/271 adapter. Use only with verified provider/clinic authorization,
 * BAA, explicit request and billing consent. Pure functions and injectable transport
 * permit synthetic tests; no real requests in the test suite. */
type Json=Record<string,unknown>;
const rec=(x:unknown):Json=>x&&typeof x==="object"&&!Array.isArray(x)?x as Json:{};
export type EligibilityCandidate={status:"ACTIVE_CANDIDATE"|"INACTIVE"|"REVIEW_REQUIRED";responseId:string|null;planName:string|null;serviceDate:string|null;identityMatched:boolean;reason:string};
const validDate=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+"T00:00:00Z"))&&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
const isText=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=160;
const normName=(s:unknown)=>typeof s==="string"?s.normalize("NFKC").trim().toLocaleUpperCase("en-US"):null;
const responseId=(s:unknown):s is string=>typeof s==="string"&&/^ec_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
export function buildEligibilityRequest(raw:unknown,npi:string,today:string) {
 const claim=rec(raw), payer=rec(claim.payer), billing=rec(claim.billing);
 if(typeof payer.id!=="string"||!/^[A-Z]{5}$/.test(payer.id)||!/^\d{10}$/.test(npi)||!validDate(today)||rec(rec(billing.billingProvider).identifiers).npi!==npi)throw new Error("Canonical payer and verified provider NPI required.");
 const s=rec(claim.insured), name=rec(rec(s.name).person);
 if(claim.patient||(claim.otherInsured!==undefined&&(!Array.isArray(claim.otherInsured)||claim.otherInsured.length))||s.paymentResponsibilityLevelCode!=="PRIMARY"||!isText(s.memberId)||!validDate(s.dateOfBirth)||!isText(name.firstName)||!isText(name.lastName))throw new Error("Only verified primary self-subscriber eligibility is supported.");
 if(!Array.isArray(claim.serviceLines)||!claim.serviceLines.length)throw new Error("No service dates.");
 const dates=new Set<string>();
 for(const line of claim.serviceLines as unknown[]){const d=rec(rec(line).datesOfService);if(!validDate(d.start)||d.start>today||(d.end!==undefined&&d.end!==d.start))throw new Error("Single past/current service date required.");dates.add(d.start);}
 if(dates.size!==1)throw new Error("Multiple service dates require separate verification.");
 const date=[...dates][0];
 const request={payerId:payer.id,provider:{npi},subscriber:{memberId:s.memberId,dateOfBirth:s.dateOfBirth,name:{person:{firstName:name.firstName,lastName:name.lastName}}},encounter:{services:[{system:"STC",value:"30"}],...(date===today?{}:{dates:{service:{start:date}}})}};
 return {request,serviceDate:date};
}
export async function getEligibilityPayer(key:string,canonicalId:string,request:typeof fetch=fetch){
 if(!key||!/^[A-Z]{5}$/.test(canonicalId))throw new Error("Canonical payer ID required.");
 const response=await request("https://payers.us.stedi.com/2024-04-01/payer/"+canonicalId,{headers:{Authorization:key,Accept:"application/json"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error("Payer directory unavailable.");
 const data:unknown=await response.json(),p=rec(rec(data).payer);
 if(p?.stediId!==canonicalId||!Array.isArray(p.coverageTypes)||!p.coverageTypes.includes("medical"))throw new Error("Exact medical payer identity not verified.");
 const ids=[canonicalId,p.primaryPayerId,...(Array.isArray(p.aliases)?p.aliases:[])].filter(isText) as string[];
 // HETS requires provider attestation and trusted US network hop chain, which
 // this version cannot attest. MBI lookup by SSN is explicitly out of scope.
 if(ids.some(x=>["CMS","MBILU"].includes(x.toUpperCase())))throw new Error("CMS HETS requires dedicated attestation and network traceability configuration.");
 const support=rec(p.transactionSupport).eligibilityCheck;
 if(typeof support!=="string"||!["SUPPORTED","ENROLLMENT_REQUIRED"].includes(support))throw new Error("Payer eligibility transaction not supported.");
 return {canonicalId,ids:[...new Set(ids)],enrollmentRequired:support==="ENROLLMENT_REQUIRED"};
}
export function parseEligibilityCandidate(raw:unknown,expected:ReturnType<typeof buildEligibilityRequest>,payer:{canonicalId:string;ids:string[]}):EligibilityCandidate {
 const r=rec(raw);
 const unknown=(reason:string,identityMatched=false):EligibilityCandidate=>({status:"REVIEW_REQUIRED",responseId:responseId(r?.id)?r.id:null,planName:null,serviceDate:null,identityMatched,reason});
 if(!r||!responseId(r.id)||(r.errors!==undefined&&(!Array.isArray(r.errors)||r.errors.length))||r.dependent||(r.dependents!==undefined&&(!Array.isArray(r.dependents)||r.dependents.length)))return unknown("Response absent, dependent, or contains payer errors.");
 if(payer.canonicalId!==expected.request.payerId||!isText(r.payerId)||!payer.ids.includes(r.payerId)||!isText(rec(r.payer).identification)||!payer.ids.includes(String(rec(r.payer).identification)))return unknown("Payer response does not exactly match the canonical directory record.");
 const s=rec(r.subscriber),p=expected.request.subscriber,name=rec(rec(s.name).person),d=rec(rec(s.dates).service);
 if(rec(r.provider).npi!==expected.request.provider.npi||s?.memberId!==p.memberId||s?.dateOfBirth!==p.dateOfBirth||normName(name.firstName)!==normName(p.name.person.firstName)||normName(name.lastName)!==normName(p.name.person.lastName))return unknown("Subscriber or billing provider identity did not match.");
 if(!validDate(d.start)||d.start!==expected.serviceDate||(d.end!==undefined&&d.end!==expected.serviceDate))return unknown("Returned service date is absent or differs from the claim.",true);
 if(!Array.isArray(r.plans)||r.plans.length!==1||!isText(rec(r.plans[0]).name))return unknown("No unique plan name; verify plan documents.",true);
 const plan=rec(r.plans[0]), benefits=rec(plan.benefits);
 if(!Array.isArray(benefits.statuses))return unknown("Coverage status absent.",true);
 const statuses=(benefits.statuses as unknown[]).map(rec).filter(x=>rec(x.service).system==="STC"&&rec(x.service).value==="30").map(x=>x.status);
 if(!statuses.length)return unknown("General plan status missing; coverage not established.",true);
 const common={responseId:r.id,planName:String(plan.name),serviceDate:expected.serviceDate,identityMatched:true};
 if(statuses.every((x:unknown)=>x==="ACTIVE_COVERAGE"))return {...common,status:"ACTIVE_CANDIDATE",reason:"Payer reports active plan-level coverage on requested date. Exact product, contract, service benefit, authorization and reimbursement still require review."};
 if(statuses.every((x:unknown)=>x==="INACTIVE"))return {...common,status:"INACTIVE",reason:"Payer returned inactive plan status; professional review required."};
 return unknown("Mixed or unrecognized plan statuses.",true);
}
export async function requestLiveEligibility(key:string,expected:ReturnType<typeof buildEligibilityRequest>,payer:{canonicalId:string;ids:string[]},request:typeof fetch=fetch){
 if(!key||payer.canonicalId!==expected.request.payerId)throw new Error("Verified payer identity required.");
 const response=await request("https://healthcare.us.stedi.com/2026-06-01/eligibility-check",{method:"POST",headers:{Authorization:key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(expected.request),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new Error("Eligibility transaction not confirmed; reconcile in clearinghouse before retrying.");
 return parseEligibilityCandidate(await response.json(),expected,payer);
}
export function reviewedEligibilityMatches(candidate:EligibilityCandidate|null,reference:unknown,planName:unknown,serviceDate:string){
 return !!(candidate&&candidate.status==="ACTIVE_CANDIDATE"&&candidate.identityMatched&&candidate.serviceDate===serviceDate&&responseId(candidate.responseId)&&candidate.responseId===reference&&isText(planName)&&candidate.planName===planName);
}
