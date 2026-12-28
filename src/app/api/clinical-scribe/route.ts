import {validateNote} from "@/lib/clinical-note";
import {approvedScribeRequest,boundedBody,clinicalScribeApproval,uuid} from "@/lib/clinical-scribe";
import {scribeAuth,scribeDatabase,scribeResponse,verifiedScribeActor,verifiedVisitBillingActor} from "@/lib/clinical-scribe-server";
import {clinicalRefillApproval} from "@/lib/clinical-refill";
import {clinicalVisitApproval,verifiedDoxyRoom} from "@/lib/clinical-visit";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  if(!approvedScribeRequest(req.headers,clinicalScribeApproval(),true))return scribeResponse({error:"Approved clinical access is unavailable."},503);
  try {
    if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return scribeResponse({error:"Invalid request format."},415);
    const body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(req,256*1024)));
    if(!body||typeof body!=="object")return scribeResponse({error:"Invalid request."},400);
    const auth=await scribeAuth();
    const visitApproval=clinicalVisitApproval(clinicalScribeApproval());
    if(body.action==="sign-in"){
      if(typeof body.email!=="string"||body.email.length>254||typeof body.password!=="string"||body.password.length>1024)return scribeResponse({error:"Invalid credentials."},400);
      const {error}=await auth.auth.signInWithPassword({email:body.email,password:body.password});
      if(error)return scribeResponse({error:"Sign-in failed."},401);
      const {data,error:factorError}=await auth.auth.mfa.listFactors();
      if(factorError||!data.totp.length){await auth.auth.signOut({scope:"local"});return scribeResponse({error:"Contact your clinic administrator to enroll MFA."},403);}
      return scribeResponse({mfa:true});
    }
    if(body.action==="verify"){
      if(typeof body.code!=="string"||!/^\d{6}$/.test(body.code))return scribeResponse({error:"Enter the six-digit authenticator code."},400);
      const {data,error}=await auth.auth.mfa.listFactors();
      if(error||!data.totp.length)return scribeResponse({error:"MFA unavailable."},403);
      const checked=await auth.auth.mfa.challengeAndVerify({factorId:data.totp[0].id,code:body.code});
      if(checked.error||(!await verifiedScribeActor(auth)&&!(visitApproval.billing&&await verifiedVisitBillingActor(auth))))return scribeResponse({error:"Verification or staff authorization failed."},403);
      return scribeResponse({ok:true});
    }
    if(body.action==="sign-out"){await auth.auth.signOut({scope:"local"});return scribeResponse({ok:true});}
    const actor=await verifiedScribeActor(auth);
    if(!actor){
      const biller=visitApproval.billing?await verifiedVisitBillingActor(auth):null;
      if(!biller)return scribeResponse({error:"Authorized clinician or approved billing staff and MFA required."},401);
      const db=scribeDatabase();
      if(body.action==="encounters"||body.action==="billing-list"){
        const {data,error}=await db.rpc("maj_visit_billing_list",{p_actor:biller});
        if(error)return scribeResponse({error:"Billing review queue unavailable."},503);
        return scribeResponse({role:"billing",handoffs:data});
      }
      if(body.action==="billing-read"&&uuid(body.handoff)){
        const {data,error}=await db.rpc("maj_visit_billing_read",{p_actor:biller,p_handoff:body.handoff});
        if(error)return scribeResponse({error:"Billing handoff access unavailable."},403);
        return scribeResponse({handoff:data});
      }
      return scribeResponse({error:"Clinician access required."},403);
    }
    const db=scribeDatabase();
    if(body.action==="encounters"){
      const {data,error}=await db.rpc("maj_scribe_list",{p_actor:actor});
      if(error)return scribeResponse({error:"Encounter access unavailable."},503);
      return scribeResponse({role:"clinician",encounters:data,dictation:clinicalScribeApproval().dictation,localDictation:clinicalScribeApproval().localDictation,telehealth:visitApproval.enabled,billingHandoff:visitApproval.billing,refills:clinicalRefillApproval(clinicalScribeApproval())});
    }
    if(!uuid(body.encounter))return scribeResponse({error:"Select an assigned encounter."},400);
    if(body.action==="local-dictation-authorize"){
      if(!clinicalScribeApproval().localDictation||body.consent!==true)return scribeResponse({error:"Local dictation is not approved."},503);
      const {error}=await db.rpc("maj_scribe_dictation_event",{p_actor:actor,p_encounter:body.encounter});
      if(error)return scribeResponse({error:"Dictation not authorized."},403);
      return scribeResponse({ok:true});
    }
    if(["visit-read","visit-start","visit-complete"].includes(body.action)){
      if(!visitApproval.enabled)return scribeResponse({error:"Video workflow is not approved."},503);
      const action=body.action.slice(6);
      if(action==="start"&&body.attested!==true)return scribeResponse({error:"Verify patient identity, consent and location before starting."},400);
      const {data,error}=await db.rpc("maj_visit_access",{p_actor:actor,p_encounter:body.encounter,p_action:action,p_attested:body.attested===true});
      if(error||!data)return scribeResponse({error:"Virtual encounter is not assigned or ready."},403);
      const room=verifiedDoxyRoom(data.room_url);
      if(data.room_url&&!room)return scribeResponse({error:"Video room configuration is invalid."},503);
      return scribeResponse({visit:{status:data.status,started_at:data.started_at,completed_at:data.completed_at,room_url:room}});
    }
    if(body.action==="billing-handoff"){
      if(!visitApproval.billing)return scribeResponse({error:"Billing handoff is not approved."},503);
      if(!uuid(body.noteId))return scribeResponse({error:"Select a saved reviewed note."},400);
      const {data,error}=await db.rpc("maj_visit_handoff",{p_actor:actor,p_encounter:body.encounter,p_note:body.noteId});
      if(error)return scribeResponse({error:"A completed visit and assigned reviewed unsigned note are required."},403);
      return scribeResponse({handoffId:data,status:"review_required"},201);
    }
    if(body.action==="history"){
      const {data,error}=await db.rpc("maj_scribe_history",{p_actor:actor,p_encounter:body.encounter});
      if(error)return scribeResponse({error:"Encounter access unavailable."},403);
      return scribeResponse({notes:data});
    }
    if(body.action==="save"){
      const note=validateNote(body.note);
      if(!note||body.reviewed!==true||!uuid(body.requestId))return scribeResponse({error:"Complete all sections and acknowledge clinician review."},400);
      const {data,error}=await db.rpc("maj_scribe_save",{p_actor:actor,p_encounter:body.encounter,p_note:note,p_request:body.requestId});
      if(error)return scribeResponse({error:"Note was not confirmed saved. Reopen history before retrying."},503);
      return scribeResponse({noteId:data},201);
    }
    return scribeResponse({error:"Unknown action."},400);
  }catch{return scribeResponse({error:"Request unavailable or invalid."},400);}
}

