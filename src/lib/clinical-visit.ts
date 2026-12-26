import type {Environment} from "./clinical-scribe";
const ref=(v?:string)=>!!v&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{5,150}$/.test(v);
export function clinicalVisitApproval(base:{enabled:boolean},env:Environment=process.env){
 const enabled=base.enabled&&env.MAJ_VISIT_ENABLE==="true"&&env.MAJ_VISIT_VENDOR==="doxy-me"&&[env.MAJ_VISIT_VIDEO_APPROVAL_REF,env.MAJ_VISIT_IDENTITY_CONSENT_POLICY_REF,env.MAJ_VISIT_INVITATION_POLICY_REF].every(ref);
 const billing=enabled&&env.MAJ_VISIT_BILLING_HANDOFF_ENABLE==="true"&&ref(env.MAJ_VISIT_BILLING_REVIEW_POLICY_REF);
 return {enabled,billing};
}
export function verifiedDoxyRoom(value:unknown){
 if(typeof value!=="string"||value.length>140)return null;
 try{
  const url=new URL(value);
  if(url.origin!=="https://doxy.me"||url.username||url.password||url.search||url.hash||!/^\/[A-Za-z0-9_-]{3,80}$/.test(url.pathname)||["signin","sign-in","login","help","support","pricing","register","signup","sign-up","dashboard"].includes(url.pathname.slice(1).toLowerCase()))return null;
  if(value!==url.href)return null;
  return url.href;
 }catch{return null;}
}
export const doxyProviderPortal="https://doxy.me/v2/sign-in/";
export const visitStatuses=["not_started","clinician_started","clinician_completed"] as const;
export type VisitStatus=typeof visitStatuses[number];
export function permittedVisitTransition(status:VisitStatus,action:"start"|"complete",attested=false){
 return action==="start"?status==="not_started"&&attested:status==="clinician_started";
}
