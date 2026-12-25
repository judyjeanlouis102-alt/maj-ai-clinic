// Only run against a newly provisioned isolated loopback gateway. This never
// uses an external service URL, payment method or real staff/patient identity.
import { randomBytes, createHmac } from "node:crypto";
import { readFileSync, statSync, openSync, closeSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute } from "node:path";
const [envFile,out] = process.argv.slice(2);
if(process.env.MAJ_SYNTHETIC_HOST_APPROVED!=="YES"||!envFile||!out||!isAbsolute(out)) throw Error("Explicit synthetic host approval and absolute private output path required");
if((statSync(envFile).mode&0o077)!==0||(statSync(dirname(out)).mode&0o077)!==0)throw Error("Private permissions required");
const config=Object.fromEntries(readFileSync(envFile,"utf8").split("\n").filter(x=>/^[A-Z_]+=/.test(x)).map(x=>[x.slice(0,x.indexOf("=")),x.slice(x.indexOf("=")+1)]));
if(config.SUPABASE_PUBLIC_URL!=="http://127.0.0.1:8000"||config.DISABLE_SIGNUP!=="true"||!config.POOLER_TENANT_ID?.startsWith("maj-synthetic-"))throw Error("Not a generated isolated stage configuration");
const key=config.SERVICE_ROLE_KEY;
const [head,payload,sig]=key.split(".");
const expected=createHmac("sha256",config.JWT_SECRET).update(head+"."+payload).digest("base64url");
if(sig!==expected||JSON.parse(Buffer.from(payload,"base64url")).role!=="service_role")throw Error("Invalid local administrator key");
const email="maj-synthetic-"+randomBytes(8).toString("hex")+"@example.com";
const password=randomBytes(24).toString("base64url")+"!Aa7";
// Reserve file before creation; never log credentials. On ambiguous result inspect
// this local test account in isolated Studio; do not automatically retry.
const fd=openSync(out,"wx",0o600);
try {
 writeFileSync(fd,JSON.stringify({email,password,status:"PENDING_MANUAL_VERIFICATION"})+"\n");
 const response=await fetch("http://127.0.0.1:8000/auth/v1/admin/users",{
  method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
  headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+key},
  body:JSON.stringify({email,password,email_confirm:true,app_metadata:{role:"biller"},user_metadata:{synthetic:true}})
 });
 if(!response.ok)throw Error("Synthetic staff provisioning failed; inspect local Studio before retrying.");
 const r=await response.json();
 if(!r.id||r.email!==email||r.app_metadata?.role!=="biller")throw Error("Synthetic staff result uncertain, inspect local Studio.");
 // fd points after initial write; append only nonsecret result to avoid truncation ambiguity.
 writeFileSync(fd,JSON.stringify({userId:r.id,status:"CREATED_SYNTHETIC"})+"\n");
 console.log("Synthetic staff user created. Credentials stored privately; do not share or commit.");
}finally{closeSync(fd)}
