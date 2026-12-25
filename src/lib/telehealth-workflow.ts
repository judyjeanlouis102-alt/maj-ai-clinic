import type { AppointmentSummary } from "./marketplace-bridge";
export type PrivateMeetingPlan={topic:string;type:2;start_time:string;duration:number;settings:{waiting_room:true;join_before_host:false;mute_upon_entry:true;auto_recording:"none";allow_multiple_devices:false}};
export function buildPrivateMeetingPlan(appointment:AppointmentSummary,startTime:string,duration:number):PrivateMeetingPlan {
  if(appointment.status!=="confirmed"||!appointment.paymentVerified) throw new Error("Verified confirmed appointment required.");
  if(!/T\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(startTime)||!Number.isFinite(Date.parse(startTime))) throw new Error("Explicit appointment timestamp and time zone required.");
  if(!Number.isInteger(duration)||duration<5||duration>120) throw new Error("Explicit duration required.");
  return {topic:"MAJ secure visit",type:2,start_time:new Date(startTime).toISOString(),duration,
    settings:{waiting_room:true,join_before_host:false,mute_upon_entry:true,auto_recording:"none",allow_multiple_devices:false}};
}
// Production creation remains disabled pending licensed host, signed BAA, and
// an appointment-owned idempotency reservation plus verified patient invitation.
