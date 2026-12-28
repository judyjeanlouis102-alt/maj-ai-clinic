import {approvedScribeRequest,boundedBody,clinicalScribeApproval,uuid} from "@/lib/clinical-scribe";
import {scribeAuth,scribeDatabase,scribeResponse,verifiedScribeActor} from "@/lib/clinical-scribe-server";
import {clinicalRefillApproval} from "@/lib/clinical-refill";
import {validateRefillCreate,validateRefillTransition} from "@/lib/refill-workflow";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function POST(req:Request){
 const approval=clinicalScribeApproval();
 if(!approvedScribeRequest(req.headers,approval,true)||!clinicalRefillApproval(approval))return scribeResponse({error:"Approved medication refill access is unavailable."},503);
 try{
  // Authenticate before accepting clinical payload. Never derive actor from body.
  const actor=await verifiedScribeActor(await scribeAuth());
  if(!actor)return scribeResponse({error:"Assigned clinician access and MFA required."},401);
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return scribeResponse({error:"Invalid request format."},415);
  const b=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBody(req,16*1024)));
  if(!b||typeof b!=="object"||Array.isArray(b)||!uuid(b.encounter))return scribeResponse({error:"Select an assigned encounter."},400);
  const db=scribeDatabase();
  if(b.action==="list"){
   const {data,error}=await db.rpc("maj_refill_list",{p_actor:actor,p_encounter:b.encounter});
   if(error||!data)return scribeResponse({error:"Refill access unavailable."},403);
   return scribeResponse(data);
  }
  if(b.action==="create"){
   const input=validateRefillCreate(b);
   if(!input||!uuid(b.medication)||!uuid(b.pharmacy)||!uuid(b.requestId))return scribeResponse({error:"Select an existing verified medication, pharmacy, source and reason."},400);
   const {data,error}=await db.rpc("maj_refill_create",{p_actor:actor,p_encounter:b.encounter,p_medication:b.medication,p_pharmacy:b.pharmacy,p_source:input.source,p_reason:input.reason,p_request:b.requestId});
   if(error||!data)return scribeResponse({error:"Request not confirmed. Refresh the queue; verify assignment, current medication and pharmacy, and check for an existing request."},409);
   return scribeResponse({id:data},201);
  }
  if(b.action==="transition"){
   const input=validateRefillTransition(b);
   if(!input||!uuid(b.refill))return scribeResponse({error:"Complete the applicable review and select a permitted outcome."},400);
   const {data,error}=await db.rpc("maj_refill_transition",{p_actor:actor,p_encounter:b.encounter,p_refill:b.refill,p_expected:input.expected,p_to:input.to,p_reason:input.reason,p_note:input.note,p_checks:input.checks});
   if(error||!data)return scribeResponse({error:"Update not confirmed. Refresh the queue and verify prescriber authority, chart currency and request status."},409);
   return scribeResponse({status:data});
  }
  return scribeResponse({error:"Unknown action."},400);
 }catch{return scribeResponse({error:"Request unavailable or invalid."},400);}
}
