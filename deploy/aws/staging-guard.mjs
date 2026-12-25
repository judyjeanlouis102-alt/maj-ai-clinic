import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
export const approvals = [
  "MAJ_CLINICAL_PROCESSING_APPROVED", "MAJ_BILLING_LIVE_APPROVED",
  "MAJ_STEDI_ELIGIBILITY_LIVE_APPROVED", "MAJ_STEDI_VALIDATION_APPROVED",
  "MAJ_STEDI_TEST_APPROVED", "MAJ_SCHEDULING_APPROVED", "MAJ_AIRTABLE_SYNC_APPROVED"
];
const forbiddenSecrets = [
  "STEDI_PRODUCTION_API_KEY","STEDI_TEST_API_KEY","SUPABASE_SERVICE_ROLE_KEY",
  "OPENAI_API_KEY","AZURE_OPENAI_API_KEY","AZURE_OPENAI_KEY","RESEND_API_KEY",
  "AIRTABLE_TOKEN","MAJ_AIRTABLE_WEBHOOK_SECRET","NEXT_PUBLIC_MARKETPLACE_SUPABASE_URL",
  "NEXT_PUBLIC_MARKETPLACE_SUPABASE_ANON_KEY","ZOOM_CLIENT_SECRET"
];
export function verifySyntheticEnvironment(env) {
  if (env.MAJ_DEPLOYMENT_MODE !== "isolated-synthetic") throw Error("Synthetic mode required");
  if (env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:8000" ||
      env.MAJ_SUPABASE_INTERNAL_URL !== "http://api-gw:8000") throw Error("Only isolated Supabase endpoints allowed");
  for (const key of approvals) if (env[key] !== "false") throw Error("Approval flag must explicitly be false: " + key);
  for (const key of forbiddenSecrets) if (env[key]) throw Error("Unexpected external credential/config: " + key);
  const parts = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").split(".");
  try {
    if (parts.length !== 3 || JSON.parse(Buffer.from(parts[1], "base64url")).role !== "anon") throw Error();
  } catch { throw Error("A generated anon-only API key is required"); }
  // The staging container is never a production activation mechanism.
  return true;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { verifySyntheticEnvironment(process.env); } catch(e) {
    console.error("Startup refused:", e.message);
    process.exit(1);
  }
  const child = spawn(process.execPath, ["server.js"], {stdio:"inherit",env:process.env});
  for(const sig of ["SIGTERM","SIGINT"]) process.on(sig,()=>child.kill(sig));
  child.on("exit",(code,signal)=>process.exit(code ?? (signal ? 1 : 0)));
  child.on("error",()=>process.exit(1));
}
