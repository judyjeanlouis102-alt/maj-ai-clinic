import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { configuredServerSupabaseEndpoint } from "@/lib/supabase-endpoint";
import { UUID, validateProfessionalClaim, moneyCents, verifyEnrollment, submitProfessionalClaim, retrieveClaimStatus, retrieveClaimTimeline, retrieveRemittance, type ClinicBillingIdentity } from "@/lib/stedi-billing";
import { evaluateClaim, assessPayment, prepareAppeal, type ClaimEvidence, type RulePack, type PaymentEvidence, type DenialEvidence } from "@/lib/payer-rules";
import { claimFingerprint, toRuleClaim, validateWithStedi, paymentFromRecordedEra, verifyPayerDirectory } from "@/lib/payer-rules-server";
import { buildEligibilityRequest, getEligibilityPayer, requestLiveEligibility, reviewedEligibilityMatches, type EligibilityCandidate } from "@/lib/stedi-eligibility-live";
export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
const success = (data: unknown, status=200) => NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
const claimsFields = "id,clinic_id,control_number,payer_id,charge_cents,state,created_at,approved_at,stedi_claim_id,vendor_status,vendor_reported_by,reported_paid_cents,last_status_at";
async function context(clinicId:unknown) {
  // Deliberate fail-closed gate; activation requires written privacy and vendor approvals.
  if (process.env.MAJ_BILLING_LIVE_APPROVED !== "true" || process.env.MAJ_CLINICAL_PROCESSING_APPROVED !== "true" ||
      !process.env.STEDI_PRODUCTION_API_KEY || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL)
    return {error:fail("Production billing is disabled pending verified enrollment, database and vendor agreements.",503)};
  if (typeof clinicId !== "string" || !UUID.test(clinicId)) return {error:fail("Clinic ID required.")};
  const session = await createSupabaseServerClient();
  const {data:{user},error:authError} = await session.auth.getUser();
  if (authError || !user || !["admin","clinic_admin","biller"].includes(user.app_metadata?.role)) return {error:fail("Authorized billing staff required.",403)};
  const db = createClient(configuredServerSupabaseEndpoint().url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  // Membership is exact and independently verified, never derived from input alone.
  const {data:member,error:memberError}=await db.from("maj_billing_members").select("role").eq("clinic_id",clinicId).eq("user_id",user.id).eq("active",true).maybeSingle();
  if(memberError || !member) return {error:fail("Clinic membership is not authorized.",403)};
  const {data:clinic,error:clinicError}=await db.from("maj_billing_clinics").select("id,stedi_provider_id,npi,ein").eq("id",clinicId).eq("active",true).maybeSingle();
  if(clinicError || !clinic) return {error:fail("Clinic billing configuration unavailable.",403)};
  const identity:ClinicBillingIdentity={stediProviderId:clinic.stedi_provider_id,npi:clinic.npi,ein:clinic.ein};
  return {db,userId:user.id,role:member.role as string,clinicId,identity,key:process.env.STEDI_PRODUCTION_API_KEY};
}
export async function GET(req:Request) {
  try {
    const ctx=await context(new URL(req.url).searchParams.get("clinicId"));
    if("error" in ctx) return ctx.error;
    const {data,error}=await ctx.db.from("maj_billing_claims").select(claimsFields).eq("clinic_id",ctx.clinicId).order("created_at",{ascending:false}).limit(100);
    if(error) return fail("Unable to retrieve claim ledger.",503);
    return success({claims:data});
  } catch {return fail("Billing unavailable.",503);}
}
export async function POST(req:Request) {
  try {
    const origin=req.headers.get("origin");
    if(!origin || new URL(origin).host!==req.headers.get("host")) return fail("Origin rejected.",403);
    if(Number(req.headers.get("content-length")||0)>250000) return fail("Request too large.",413);
    const raw=await req.text();
    if(raw.length>250000) return fail("Request too large.",413);
    const input=JSON.parse(raw);
    const ctx=await context(input.clinicId);
    if("error" in ctx) return ctx.error;
    const {db,userId,role,clinicId,identity,key}=ctx;
    const audit=async (event:string,claimId?:string) => {
      const {error}=await db.from("maj_billing_audit").insert({clinic_id:clinicId,actor_id:userId,claim_id:claimId||null,event});
      if(error) throw new Error("Audit unavailable.");
    };
    const action=input.action;
    if(action==="enrollment"){
      if(typeof input.payerId!=="string"||!["professionalClaimSubmission","claimPayment","claimStatus","eligibilityCheck"].includes(input.transaction)) return fail("Exact payer and transaction required.");
      const result=await verifyEnrollment(key,identity,input.payerId,input.transaction);
      await audit("ENROLLMENT_CHECK");
      return success(result);
    }
    if(action==="draft"){
      if(!["biller","clinic_admin"].includes(role)) return fail("Drafting not permitted.",403);
      let payload;
      try {payload=validateProfessionalClaim(input.payload,identity);}catch(e){return fail(e instanceof Error?e.message:"Invalid claim.");}
      // Server-generated globally unique PCN; no AI inference or user-supplied ID reuse.
      const controlNumber=randomUUID().replaceAll("-","").toUpperCase();
      payload={...payload,billing:{...payload.billing,patientControlNumber:controlNumber}};
      const {data,error}=await db.from("maj_billing_claims").insert({clinic_id:clinicId,created_by:userId,control_number:controlNumber,payer_id:payload.payer.id,payload,charge_cents:moneyCents(payload.billing.totalCharge)}).select(claimsFields).single();
      if(error||!data) return fail("Draft could not be stored.",503);
      await audit("DRAFT_CREATED",data.id);
      return success({claim:data},201);
    }
    if(typeof input.claimId!=="string"||!UUID.test(input.claimId)) return fail("Claim ID required.");
    const {data:claim,error:lookupError}=await db.from("maj_billing_claims").select("*").eq("id",input.claimId).eq("clinic_id",clinicId).maybeSingle();
    if(lookupError||!claim) return fail("Claim not found.",404);
    // Only service-provisioned evidence can establish payer, plan, clinical evidence,
    // contract terms or policy applicability. Browser input can NEVER supply it.
    const loadRules = async()=>{
      const {data:ev,error:evError}=await ctx.db.from("maj_rule_claim_evidence")
        .select("profile_id,payload_digest,evidence,payment_expectation,denial_evidence,approved_by")
        .eq("clinic_id",ctx.clinicId).eq("claim_id",claim.id).eq("active",true).maybeSingle();
      if(evError||!ev||ev.payload_digest!==claimFingerprint(claim.payload)||ev.approved_by===claim.created_by) return {ev:null,evidence:null,pack:null};
      const {data:row,error:packError}=await ctx.db.from("maj_rule_profiles")
        .select("pack,approved_by").eq("clinic_id",ctx.clinicId).eq("id",ev.profile_id).eq("active",true).maybeSingle();
      return {ev,evidence:ev.evidence as ClaimEvidence,pack:packError||!row||row.approved_by===claim.created_by?null:row.pack as RulePack};
    };
    const today=()=>{const d=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const part=(k:string)=>d.find(x=>x.type===k)?.value;return part("year")+"-"+part("month")+"-"+part("day");};
    const preflight=async()=>{
      const {evidence,pack}=await loadRules();
      validateProfessionalClaim(claim.payload,ctx.identity);
      const normalized=toRuleClaim(claim.payload);
      // Require an actual immutable 271 candidate tied to the exact persisted claim
      // and independently verified plan identity. Neither the 271 nor this check
      // establishes exact contract, authorization, medical necessity or payment.
      const dates=[...new Set(normalized.lines.map(l=>l.date))];
      if(dates.length!==1)return evaluateClaim(normalized,null,pack,today(),"reviewed");
      const {data:check,error}=await db.from("maj_billing_eligibility_checks").select("candidate")
        .eq("clinic_id",clinicId).eq("claim_id",claim.id).eq("payload_digest",claimFingerprint(claim.payload)).eq("service_date",dates[0]).eq("state","RECORDED").maybeSingle();
      const matches=!error&&check&&evidence&&reviewedEligibilityMatches(check.candidate as EligibilityCandidate,evidence.eligibilityReference,evidence.verifiedPlanName,dates[0]);
      return evaluateClaim(normalized,matches?evidence:null,pack,today(),"reviewed");
    };
    if(action==="eligibility"){
      if(process.env.MAJ_STEDI_ELIGIBILITY_LIVE_APPROVED!=="true")return fail("Real 270/271 eligibility is not authorized.",503);
      if(!["clinic_admin","biller"].includes(role)||input.confirmEligibility!==true||claim.state!=="DRAFT")return fail("Explicit authorization for this actual draft and eligibility transaction is required.",403);
      validateProfessionalClaim(claim.payload,identity);
      const expected=buildEligibilityRequest(claim.payload,identity.npi,today());
      const digest=claimFingerprint(claim.payload);
      const selector=()=>db.from("maj_billing_eligibility_checks").select("id,state,candidate").eq("clinic_id",clinicId).eq("claim_id",claim.id).eq("payload_digest",digest).eq("service_date",expected.serviceDate);
      const {data:existing,error:lookup}=await selector().maybeSingle();
      if(lookup)return fail("Eligibility ledger unavailable; no request sent.",503);
      if(existing)return existing.state==="RECORDED"?success({candidate:existing.candidate,cached:true,notice:"Existing evidence only; not current eligibility or payment guarantee."}):fail("Prior request unresolved. Reconcile clearinghouse before attempting another transaction.",409);
      const payer=await getEligibilityPayer(key,expected.request.payerId);
      if(payer.enrollmentRequired){
        const enrolled=await verifyEnrollment(key,identity,expected.request.payerId,"eligibilityCheck");
        if(!enrolled.verified)return fail("Eligibility enrollment not verified. No payer request sent.",409);
      }
      await audit("ELIGIBILITY_REQUEST_AUTHORIZED",claim.id);
      // Unique atomic reservation prevents replay, duplicate spend, and ambiguous retry.
      const {data:reserved,error:reserveError}=await db.from("maj_billing_eligibility_checks").insert({clinic_id:clinicId,claim_id:claim.id,payload_digest:digest,service_date:expected.serviceDate,state:"REQUESTING",requested_by:userId}).select("id").single();
      if(reserveError||!reserved)return fail("Check already reserved or ledger unavailable; no request sent.",409);
      try{
        const candidate=await requestLiveEligibility(key,expected,payer);
        const {data:recorded,error}=await db.from("maj_billing_eligibility_checks").update({candidate,state:"RECORDED",recorded_at:new Date().toISOString()}).eq("id",reserved.id).eq("clinic_id",clinicId).eq("claim_id",claim.id).eq("state","REQUESTING").select("id").maybeSingle();
        if(error||!recorded)throw new Error("Eligibility persistence not confirmed.");
        await audit("ELIGIBILITY_RESPONSE_RECORDED",claim.id);
        return success({candidate,cached:false,notice:"Payer response is not plan identity, service coverage, authorization or payment guarantee."});
      }catch{
        await db.from("maj_billing_eligibility_checks").update({state:"UNKNOWN"}).eq("id",reserved.id).eq("clinic_id",clinicId).eq("claim_id",claim.id).eq("state","REQUESTING");
        return fail("Eligibility outcome requires clearinghouse reconciliation. No automatic retry.",502);
      }
    };
    if(action==="preflight"){
      const result=await preflight();
      await audit("PAYER_RULE_PREFLIGHT",claim.id);
      return success(result);
    }
    if(action==="payment_review"){
      if(claim.state!=="RECEIVED"||typeof input.transactionId!=="string"||!UUID.test(input.transactionId))return fail("Verified matched ERA required.",409);
      const {ev}=await loadRules();
      const {data:era,error:eraError}=await ctx.db.from("maj_billing_remittances").select("transaction_id,paid_cents,claim_status_code,bank_receipt_verified")
        .eq("clinic_id",ctx.clinicId).eq("claim_id",claim.id).eq("transaction_id",input.transactionId).maybeSingle();
      const expectation=ev?.payment_expectation as PaymentEvidence|null;
      const result=assessPayment(!eraError&&era&&expectation?paymentFromRecordedEra(expectation,era):null,"reviewed");
      await audit("CONTRACT_PAYMENT_REVIEW",claim.id);
      return success(result);
    }
    if(action==="appeal_draft"){
      if(claim.state!=="RECEIVED")return fail("Recorded payer decision required.",409);
      const {ev,evidence,pack}=await loadRules();
      const result=prepareAppeal((ev?.denial_evidence??null) as DenialEvidence|null,pack,evidence?.scope??null,today(),"reviewed");
      await audit("APPEAL_DRAFT_REVIEW",claim.id);
      return success(result);
    }
    if(action==="approve"){
      if(!["clinic_admin","reviewer"].includes(role)||claim.created_by===userId||input.confirmReviewed!==true||claim.state!=="DRAFT") return fail("Independent authorized reviewer and explicit attestation required.",403);
      validateProfessionalClaim(claim.payload,identity);
      const rules=await preflight();
      if(rules.status!=="RULE_CHECKS_PASSED")return fail("Payer rule review incomplete. Run preflight and resolve documented findings.",409);
      await audit("REVIEW_APPROVAL_REQUESTED",claim.id);
      const {data,error}=await db.from("maj_billing_claims").update({state:"APPROVED",approved_by:userId,approved_at:new Date().toISOString()}).eq("id",claim.id).eq("clinic_id",clinicId).eq("state","DRAFT").select(claimsFields).maybeSingle();
      if(error||!data) return fail("Claim approval failed or was already changed.",409);
      return success({claim:data});
    }
    if(action==="submit"){
      if(!["clinic_admin","biller"].includes(role)||input.confirmTransmit!==true||claim.state!=="APPROVED"||!claim.approved_by||claim.approved_by===claim.created_by) return fail("An independently reviewed and expressly confirmed claim is required.",403);
      validateProfessionalClaim(claim.payload,identity);
      const rules=await preflight();
      if(rules.status!=="RULE_CHECKS_PASSED")return fail("Payer rule review incomplete or stale. Claim not sent.",409);
      if(process.env.MAJ_STEDI_VALIDATION_APPROVED!=="true")return fail("Non-transmitting vendor validation is not authorized. Claim not sent.",503);
      const directory=await verifyPayerDirectory(key,claim.payer_id);
      if(!directory.verified)return fail("Canonical medical payer and 837P support not verified. Claim not sent.",409);
      const vendorValidation=await validateWithStedi(key,claim.payload);
      if(!vendorValidation.passed){await audit("VENDOR_VALIDATION_FAILED",claim.id);return fail("Clearinghouse pre-submission edits rejected the claim. Authorized biller review required.",409);}
      await audit("VENDOR_VALIDATION_PASSED",claim.id);
      const enrollment=await verifyEnrollment(key,identity,claim.payer_id,"professionalClaimSubmission");
      if(!enrollment.verified) return fail("No exact LIVE enrollment; claim not sent.",409);
      await audit("SUBMISSION_REQUESTED",claim.id);
      // Atomic state reservation prevents browser retries or parallel requests issuing duplicates.
      const {data:reserved,error:reserveError}=await db.from("maj_billing_claims").update({state:"SUBMITTING",enrollment_id:enrollment.enrollmentId}).eq("id",claim.id).eq("clinic_id",clinicId).eq("state","APPROVED").select("id").maybeSingle();
      if(reserveError||!reserved) return fail("Claim is not available for submission.",409);
      try {
        const receipt=await submitProfessionalClaim(key,claim.payload,identity,claim.idempotency_key);
        const {error}=await db.from("maj_billing_claims").update({state:"RECEIVED",stedi_claim_id:receipt.claimId,stedi_submission_id:receipt.submissionId}).eq("id",claim.id).eq("clinic_id",clinicId).eq("state","SUBMITTING");
        if(error) throw new Error("Receipt persistence failed.");
        await audit("CLEARINGHOUSE_RECEIPT_RECORDED",claim.id);
        return success({receipt,notice:"Receipt is not payer acceptance or payment."});
      } catch {
        await db.from("maj_billing_claims").update({state:"UNKNOWN"}).eq("id",claim.id).eq("clinic_id",clinicId).eq("state","SUBMITTING");
        return fail("Transmission outcome requires manual clearinghouse verification. Do not resend blindly.",502);
      }
    }
    if(action==="status"){
      if(claim.state!=="RECEIVED"||!claim.stedi_claim_id) return fail("No verified clearinghouse receipt.",409);
      const result=await retrieveClaimStatus(key,claim.stedi_claim_id,claim.control_number,claim.payer_id);
      const {error}=await db.from("maj_billing_claims").update({vendor_status:result.status,vendor_reported_by:result.reportedBy,reported_paid_cents:result.reportedPaidCents,last_status_at:new Date().toISOString()}).eq("id",claim.id).eq("clinic_id",clinicId);
      if(error) return fail("Claim status could not be recorded.",503);
      await audit("STATUS_RETRIEVED",claim.id);
      return success(result);
    }
    if(action==="timeline"){
      if(claim.state!=="RECEIVED"||!claim.stedi_claim_id||!claim.stedi_submission_id) return fail("No verified clearinghouse receipt.",409);
      const result=await retrieveClaimTimeline(key,{claimId:claim.stedi_claim_id,submissionId:claim.stedi_submission_id,controlNumber:claim.control_number,payerId:claim.payer_id,chargeCents:Number(claim.charge_cents)});
      await audit("CLAIM_TIMELINE_RETRIEVED",claim.id);
      return success(result);
    }
    if(action==="reconcile"){
      if(claim.state!=="RECEIVED"||!claim.stedi_claim_id||typeof input.transactionId!=="string"||!UUID.test(input.transactionId)) return fail("Verified claim and exact ERA transaction ID required.");
      const enrollment=await verifyEnrollment(key,identity,claim.payer_id,"claimPayment");
      if(!enrollment.verified) return fail("ERA enrollment is not verified.",409);
      // Control number is globally unique AND vendor charge must match. Only matched
      // claim financial data is returned, never the unfiltered ERA or patient data.
      const result=await retrieveRemittance(key,input.transactionId,claim.control_number,Number(claim.charge_cents));
      const {error}=await db.from("maj_billing_remittances").upsert({clinic_id:clinicId,claim_id:claim.id,transaction_id:result.transactionId,payer_claim_control_number:result.payerClaimControlNumber,paid_cents:result.paidCents,patient_responsibility_cents:result.patientResponsibilityCents,claim_status_code:result.claimStatusCode,recorded_by:userId},{onConflict:"claim_id,transaction_id",ignoreDuplicates:true});
      if(error) return fail("ERA could not be recorded.",503);
      await audit("ERA_MATCHED",claim.id);
      return success({remittance:result,notice:"ERA is not confirmation of cash settlement; reconcile the actual EFT or check separately."});
    }
    return fail("Unknown billing action.");
  } catch {return fail("Billing operation not completed. Check authorized configuration and claim ledger.",503);}
}

