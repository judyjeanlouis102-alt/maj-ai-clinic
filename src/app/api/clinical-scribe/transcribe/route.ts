import {approvedScribeRequest,audioExtension,boundedBody,clinicalScribeApproval,MAX_AUDIO,transcribeRecording,uuid} from "@/lib/clinical-scribe";
import {scribeAuth,scribeDatabase,scribeResponse,verifiedScribeActor} from "@/lib/clinical-scribe-server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:Request){
  const approval=clinicalScribeApproval();
  if(!approval.dictation||!approvedScribeRequest(req.headers,approval,true))return scribeResponse({error:"Approved transcription is unavailable."},503);
  const encounter=req.headers.get("x-maj-encounter"), type=req.headers.get("content-type")||"";
  if(!uuid(encounter)||req.headers.get("x-maj-dictation-consent")!=="confirmed")return scribeResponse({error:"Assigned encounter and recording consent required."},400);
  try{
    const actor=await verifiedScribeActor(await scribeAuth());
    if(!actor)return scribeResponse({error:"Authorized clinician and MFA required."},401);
    const db=scribeDatabase();
    const {error}=await db.rpc("maj_scribe_dictation_event",{p_actor:actor,p_encounter:encounter});
    if(error)return scribeResponse({error:"Encounter not authorized or dictation limit reached."},403);
    const audio=await boundedBody(req,MAX_AUDIO);
    if(!audioExtension(type,audio))return scribeResponse({error:"Unsupported or invalid audio recording."},415);
    const text=await transcribeRecording(audio,type);
    // Recheck active assignment before releasing the output.
    const verified=await db.rpc("maj_scribe_check",{p_actor:actor,p_encounter:encounter});
    if(verified.error||verified.data!==true)return scribeResponse({error:"Encounter authorization ended."},403);
    return scribeResponse({text});
  }catch{return scribeResponse({error:"Transcription failed. No note was saved."},502);}
}
