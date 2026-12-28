import type {Environment} from "./clinical-scribe";
const ref=(value?:string)=>!!value&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{5,150}$/.test(value);
export function clinicalRefillApproval(approval:{enabled:boolean},env:Environment=process.env){
 return approval.enabled&&env.MAJ_REFILL_ENABLE==="true"&&[env.MAJ_REFILL_CLINIC_POLICY_REF,env.MAJ_REFILL_MEDICATION_SOURCE_APPROVAL_REF,env.MAJ_REFILL_PRESCRIBER_VERIFICATION_REF].every(ref);
}
