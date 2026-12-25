// Real built Next.js HTTP server, mocked loopback Supabase auth only.
// Never run with production secrets or remote endpoints. No database calls.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { existsSync } from "node:fs";
const base="http://127.0.0.1:4766", internal="http://127.0.0.1:18766";
const b64=(s)=>Buffer.from(JSON.stringify(s)).toString("base64url");
const user=(staff)=>({id:staff?"11111111-1111-4111-8111-111111111111":"22222222-2222-4222-8222-222222222222",aud:"authenticated",role:"authenticated",email:"synthetic@example.invalid",email_confirmed_at:"2026-12-25T00:00:00Z",created_at:"2026-12-25T00:00:00Z",app_metadata:{role:staff?"biller":"patient"},user_metadata:{role:"biller"}});
const now=Math.floor(Date.now()/1000);
function fake(staff){
 const u=user(staff);
 const token=b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:u.id,aud:"authenticated",role:"authenticated",iat:now,exp:now+500})+".test";
 return {token,cookie:"sb-127-auth-token=base64-"+b64({access_token:token,refresh_token:"test-only-refresh",token_type:"bearer",expires_in:500,expires_at:now+500,user:u})};
}
const staff=fake(true),patient=fake(false);
let vendorCalls=0;
const mock=createServer((req,res)=>{
 if(req.url==="/auth/v1/user" && req.method==="GET"){
  vendorCalls++;
  const h=req.headers.authorization;
  const u=h==="Bearer "+staff.token?user(true):h==="Bearer "+patient.token?user(false):null;
  res.writeHead(u?200:401,{"Content-Type":"application/json"});
  res.end(JSON.stringify(u??{message:"Invalid synthetic session"}));
 }else{res.writeHead(404,{"Content-Type":"application/json"});res.end(JSON.stringify({message:"Unexpected mock call"}))}
});
if(!existsSync(".next/standalone/server.js")) throw Error("Build standalone first.");
mock.listen(18766,"127.0.0.1");await once(mock,"listening");
const child=spawn(process.execPath,[".next/standalone/server.js"],{
 env:{PATH:process.env.PATH,HOME:process.env.HOME,NODE_ENV:"production",HOSTNAME:"127.0.0.1",PORT:"4766",
 NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:8000",NEXT_PUBLIC_SUPABASE_ANON_KEY:"synthetic-build-only",
 MAJ_SUPABASE_INTERNAL_URL:internal,MAJ_DEPLOYMENT_MODE:"isolated-synthetic",
 // Even if live flags were accidentally set the synthetic middleware gate must hold.
 MAJ_CLINICAL_PROCESSING_APPROVED:"true",MAJ_BILLING_LIVE_APPROVED:"true",MAJ_STEDI_TEST_APPROVED:"false"},
 stdio:["ignore","ignore","inherit"]
});
try{
 let ready=false;
 for(let i=0;i<40;i++){try{ready=(await fetch(base)).ok;if(ready)break}catch{}await sleep(150);}
 assert.ok(ready,"Local server did not respond");
 const cases=[
  ["/billing/rules","GET",200,staff.cookie],
  ["/dashboard","GET",403,patient.cookie],
  ["/dashboard","GET",307,"incorrect-cookie="+staff.cookie.split("=")[1]],
  ["/api/billing/claims","POST",503,staff.cookie],
  ["/api/scribe","POST",503,staff.cookie],
  ["/api/scheduling/list","POST",503,staff.cookie],
  ["/api/insurance/payers?query=Aetna","GET",503,staff.cookie]
 ];
 for(const [path,method,status,cookie] of cases){
  const result=await fetch(base+path,{method,redirect:"manual",headers:{Cookie:cookie,Origin:base},...(method==="POST"?{body:"{}"}:{})});
  console.log(method,path,result.status);
  assert.equal(result.status,status);
 }
 assert.ok(vendorCalls>=6,"Mock authenticated user verification was not exercised");
 console.log("7/7 authenticated HTTP checks passed (local mock auth only).");
}finally{child.kill("SIGTERM");mock.close();}
