import "server-only";
import {cookies} from "next/headers";
import {createServerClient} from "@supabase/ssr";
import {createClient} from "@supabase/supabase-js";
import {configuredServerSupabaseEndpoint} from "./supabase-endpoint";
import {clinicalScribeApproval} from "./clinical-scribe";

export async function scribeAuth(){
  if(!clinicalScribeApproval().enabled)throw new Error("Not approved");
  const store=await cookies();
  const endpoint=configuredServerSupabaseEndpoint();
  return createServerClient(endpoint.url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
    cookieOptions:{name:endpoint.cookieName+"-clinical-scribe",secure:true,httpOnly:true,sameSite:"strict",path:"/"},
    cookies:{getAll:()=>store.getAll(),setAll:values=>values.forEach(({name,value,options})=>store.set(name,value,{...options,secure:true,httpOnly:true,sameSite:"strict",path:"/"}))},
  });
}
export function scribeDatabase(){
  if(!clinicalScribeApproval().enabled)throw new Error("Not approved");
  const endpoint=configuredServerSupabaseEndpoint();
  return createClient(endpoint.url,process.env.MAJ_SCRIBE_DATABASE_SERVICE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
}
export async function verifiedScribeActor(auth:Awaited<ReturnType<typeof scribeAuth>>){
  const {data:{user},error}=await auth.auth.getUser();
  if(error||!user||user.is_anonymous||!["clinician","provider"].includes(String(user.app_metadata?.role)))return null;
  const assurance=await auth.auth.mfa.getAuthenticatorAssuranceLevel();
  return !assurance.error&&assurance.data.currentLevel==="aal2"&&assurance.data.nextLevel==="aal2"?user.id:null;
}
export function scribeResponse(body:unknown,status=200){
  return Response.json(body,{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
}

export async function verifiedVisitBillingActor(auth:Awaited<ReturnType<typeof scribeAuth>>){
  const {data:{user},error}=await auth.auth.getUser();
  if(error||!user||user.is_anonymous||!["biller","clinic_admin"].includes(String(user.app_metadata?.role)))return null;
  const assurance=await auth.auth.mfa.getAuthenticatorAssuranceLevel();
  return !assurance.error&&assurance.data.currentLevel==="aal2"&&assurance.data.nextLevel==="aal2"?user.id:null;
}
