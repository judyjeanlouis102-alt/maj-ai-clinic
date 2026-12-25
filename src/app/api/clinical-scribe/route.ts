import {validateNote} from "@/lib/clinical-note";
import {approvedScribeRequest,boundedBody,clinicalScribeApproval,uuid} from "@/lib/clinical-scribe";
import {scribeAuth,scribeDatabase,scribeResponse,verifiedScribeActor} from "@/lib/clinical-scribe-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  if(!approvedScribeRequest(req.headers,clinicalScribeApproval(),true))return scribeResponse({error:"Approved clinical access is unavailable."},503);
  try {
    if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return scribeResponse({error:"Invalid request format."},415);
    const body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(req,256*1024)));
    if(!body||typeof body!=="object")return scribeResponse({error:"Invalid request."},400);
    const auth=await scribeAuth();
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
      if(checked.error||!await verifiedScribeActor(auth))return scribeResponse({error:"Verification or staff authorization failed."},403);
      return scribeResponse({ok:true});
    }
    if(body.action==="sign-out"){await auth.auth.signOut({scope:"local"});return scribeResponse({ok:true});}
    const actor=await verifiedScribeActor(auth);
    if(!actor)return scribeResponse({error:"Authorized clinician and MFA required."},401);
    const db=scribeDatabase();
    if(body.action==="encounters"){
      const {data,error}=await db.rpc("maj_scribe_list",{p_actor:actor});
      if(error)return scribeResponse({error:"Encounter access unavailable."},503);
      return scribeResponse({encounters:data,dictation:clinicalScribeApproval().dictation});
    }
    if(!uuid(body.encounter))return scribeResponse({error:"Select an assigned encounter."},400);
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
