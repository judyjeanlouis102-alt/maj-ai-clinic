/** No patient payload may be read until the dedicated deployment is approved. */
export type Environment = Record<string, string | undefined>;
const reference = (value?: string) => !!value && /^[A-Za-z0-9][A-Za-z0-9._:/-]{5,150}$/.test(value);
function validOrigin(value?: string) {
  try {
    const url = new URL(value || "");
    return url.protocol === "https:" && value === url.origin &&
      !["majclinic.com","www.majclinic.com","localhost","127.0.0.1"].includes(url.hostname) &&
      !url.hostname.endsWith(".vercel.app") && url.hostname.includes(".") ? url.origin : null;
  } catch { return null; }
}
export function clinicalScribeApproval(env: Environment = process.env, now = Date.now()) {
  const origin = validOrigin(env.MAJ_SCRIBE_APPROVED_ORIGIN);
  const expires = Date.parse(env.MAJ_SCRIBE_APPROVAL_EXPIRES_AT || "");
  const enabled = env.VERCEL !== "1" && env.MAJ_DEPLOYMENT_MODE === "approved-clinical-scribe" &&
    env.NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY !== "1" && env.MAJ_SCRIBE_ENABLE === "true" &&
    !!origin && Number.isFinite(expires) && expires > now &&
    [env.MAJ_SCRIBE_HOSTING_BAA_REF,env.MAJ_SCRIBE_DATABASE_APPROVAL_REF,env.MAJ_SCRIBE_SECURITY_ACCEPTANCE_REF,env.MAJ_SCRIBE_CLINIC_APPROVAL_REF].every(reference) &&
    !!env.NEXT_PUBLIC_SUPABASE_URL && !!env.NEXT_PUBLIC_SUPABASE_ANON_KEY && !!env.MAJ_SCRIBE_DATABASE_SERVICE_KEY;
  const dictation = enabled && env.MAJ_SCRIBE_DICTATION_ENABLE === "true" &&
    [env.MAJ_SCRIBE_TRANSCRIPTION_BAA_REF,env.MAJ_SCRIBE_TRANSCRIPTION_RETENTION_REF,env.MAJ_SCRIBE_TRANSCRIPTION_MODEL_APPROVAL_REF].every(reference) &&
    env.MAJ_SCRIBE_TRANSCRIPTION_MODEL === "gpt-transcribe" && !!env.MAJ_SCRIBE_TRANSCRIPTION_API_KEY && !!env.MAJ_SCRIBE_TRANSCRIPTION_PROJECT;
  const localDictation=enabled&&env.MAJ_SCRIBE_LOCAL_DICTATION_ENABLE==="true"&&[env.MAJ_SCRIBE_LOCAL_DEVICE_APPROVAL_REF,env.MAJ_SCRIBE_LOCAL_PRIVACY_APPROVAL_REF].every(reference);
  return {enabled,dictation,localDictation,origin};
}
export function approvedScribeRequest(headers: Headers, approval = clinicalScribeApproval(), mutation = false) {
  if (!approval.enabled || !approval.origin) return false;
  const host = new URL(approval.origin).host;
  // Requires an approved TLS ingress that strips and overwrites forwarded headers,
  // with the app port unreachable directly. Never trust a client-supplied origin alone.
  return headers.get("host") === host && headers.get("x-forwarded-proto") === "https" &&
    (!mutation || headers.get("origin") === approval.origin);
}
export const uuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const MAX_AUDIO = 8*1024*1024;
export async function boundedBody(req:Request, max:number) {
  const declared = req.headers.get("content-length");
  if(declared !== null && (!/^\d+$/.test(declared) || Number(declared)>max)) throw new Error("Invalid body size");
  if(!req.body) throw new Error("Missing body");
  const reader=req.body.getReader(); const chunks:Uint8Array[]=[]; let size=0;
  try {
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new Error("Body too large");}chunks.push(value);}
  } finally { reader.releaseLock(); }
  const data=new Uint8Array(size);let pos=0;for(const c of chunks){data.set(c,pos);pos+=c.byteLength;}return data;
}
export function audioExtension(type:string, data:Uint8Array) {
  const mime=type.split(";")[0].trim().toLowerCase();
  if(data.length<32 || data.length>MAX_AUDIO)return null;
  const part=(start:number,end:number)=>String.fromCharCode(...data.slice(start,end));
  if(mime==="audio/webm"&&data[0]===0x1a&&data[1]===0x45&&data[2]===0xdf&&data[3]===0xa3)return "webm";
  if(mime==="audio/mp4"&&part(4,8)==="ftyp")return "mp4";
  if(mime==="audio/ogg"&&part(0,4)==="OggS")return "ogg";
  if(mime==="audio/wav"&&part(0,4)==="RIFF"&&part(8,12)==="WAVE")return "wav";
  return null;
}
export async function transcribeRecording(data:Uint8Array,type:string,env:Environment=process.env,send:typeof fetch=fetch){
  if(!clinicalScribeApproval(env).dictation)throw new Error("Dictation not approved");
  const extension=audioExtension(type,data);if(!extension)throw new Error("Unsupported audio");
  const form=new FormData();
  form.set("model","gpt-transcribe");
  form.set("file",new Blob([new Uint8Array(data)],{type:type.split(";")[0]}),"dictation."+extension);
  const response=await send("https://api.openai.com/v1/audio/transcriptions",{method:"POST",headers:{Authorization:"Bearer "+env.MAJ_SCRIBE_TRANSCRIPTION_API_KEY,"OpenAI-Project":env.MAJ_SCRIBE_TRANSCRIPTION_PROJECT!},body:form,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(90000)});
  if(!response.ok)throw new Error("Transcription unavailable");
  const result=await response.json();
  if(typeof result.text!=="string"||!result.text.trim()||result.text.length>48000)throw new Error("Invalid transcript");
  return result.text.trim();
}
