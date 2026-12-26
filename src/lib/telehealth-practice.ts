/** Local workflow only. No links, calls, invitation or patient data. */
import type {VisitStatus} from "./workspace-sample";
export const virtualReadinessItems=["Confirm fictional visit details","Review consent and location workflow","Verify private setting and equipment"] as const;
export type VirtualReadinessItem=typeof virtualReadinessItems[number];
export function virtualReady(status:VisitStatus,checks:readonly VirtualReadinessItem[]){
 return status==="Checked in"&&virtualReadinessItems.every(item=>checks.includes(item));
}

export type PracticeVisitPacket={visitId:string;note:import("./practice-dictation").VoiceNote;templateId:import("./practice-dictation").PracticeTemplateId;status:"review_required"};
