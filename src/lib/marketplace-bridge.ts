// Only the Marketplace's authenticated provider API is used. No shared database
// service-role credential and no direct patient table access from MAJClinic.
const ROOT="https://www.majcareconnect.com";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
export type AppointmentSummary={id:string;status:string;appointmentType:string|null;preferredDate:string|null;preferredTime:string|null;paymentVerified:boolean};
export async function listMarketplaceAppointments(accessToken:string,request:typeof fetch=fetch):Promise<AppointmentSummary[]> {
  if(!accessToken.trim()) throw new Error("Verified marketplace provider session required.");
  const res=await request(ROOT+"/api/appointments/provider-list",{method:"POST",headers:{Authorization:"Bearer "+accessToken},cache:"no-store",signal:AbortSignal.timeout(15000),redirect:"error"});
  if(!res.ok) throw new Error("Marketplace provider list unavailable.");
  const data: unknown=await res.json();
  if(!record(data)||!Array.isArray(data.appointments)) throw new Error("Invalid marketplace response.");
  return (data.appointments as unknown[]).filter((x): x is Record<string, unknown> & {id:string} => record(x)&&typeof x.id==="string"&&uuid.test(x.id)).map(x=>({
    id:x.id,status:typeof x.status==="string"?x.status:"unknown",
    appointmentType:typeof x.appointment_type==="string"?x.appointment_type:null,
    preferredDate:typeof x.preferred_date==="string"?x.preferred_date:null,
    preferredTime:typeof x.preferred_time==="string"?x.preferred_time:null,
    paymentVerified:x.lead_fee_paid===true&&x.payment_status==="paid",
    // Intentionally omit even eligible patient name/email/phone/reason.
  }));
}
