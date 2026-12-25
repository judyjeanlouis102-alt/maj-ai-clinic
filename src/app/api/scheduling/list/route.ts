import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { configuredServerSupabaseEndpoint } from "@/lib/supabase-endpoint";
import { listMarketplaceAppointments } from "@/lib/marketplace-bridge";
import { UUID } from "@/lib/stedi-billing";
export const runtime="nodejs";
const error=(message:string,status:number)=>NextResponse.json({error:message},{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:Request){
  // Cross-project account linking and vendor privacy approval are prerequisites.
  if(process.env.MAJ_SCHEDULING_APPROVED!=="true"||process.env.MAJ_CLINICAL_PROCESSING_APPROVED!=="true"||
    !process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_URL||!process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_ANON_KEY||
    !process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY) return error("Linked provider scheduling is not enabled.",503);
  try {
    const {clinicId}=await req.json();
    if(typeof clinicId!=="string"||!UUID.test(clinicId))return error("Clinic ID required.",400);
    const clinicSession=await createSupabaseServerClient();
    const {data:{user},error:authError}=await clinicSession.auth.getUser();
    if(authError||!user||!["provider","clinician","clinic_admin","admin"].includes(user.app_metadata?.role))return error("Verified clinic provider required.",403);
    const db=createClient(configuredServerSupabaseEndpoint().url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:member}=await db.from("maj_billing_members").select("user_id").eq("clinic_id",clinicId).eq("user_id",user.id).eq("active",true).maybeSingle();
    const {data:link}=await db.from("maj_marketplace_provider_links").select("marketplace_user_id,marketplace_provider_id").eq("clinic_id",clinicId).eq("user_id",user.id).eq("approved",true).maybeSingle();
    if(!member||!link)return error("No authorized clinic/provider link.",403);
    const store=await cookies();
    const marketplace=createServerClient(process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_URL,process.env.NEXT_PUBLIC_MARKETPLACE_SUPABASE_ANON_KEY,{
      cookieOptions:{name:"maj-marketplace-auth"},
      cookies:{getAll:()=>store.getAll(),setAll:(values)=>values.forEach(({name,value,options})=>store.set(name,value,{...options,httpOnly:true,secure:true,sameSite:"lax"}))}
    });
    const verified=await marketplace.auth.getUser();
    if(verified.error||!verified.data.user||verified.data.user.id!==link.marketplace_user_id||!verified.data.user.email_confirmed_at)return error("Verified linked marketplace provider session required.",403);
    const {data:provider}=await marketplace.from("providers").select("id").eq("id",link.marketplace_provider_id).eq("user_id",link.marketplace_user_id).eq("approved",true).maybeSingle();
    if(!provider)return error("Marketplace provider ownership not verified.",403);
    const {data:session,error:sessionError}=await marketplace.auth.getSession();
    if(sessionError||!session.session?.access_token)return error("Marketplace session required.",403);
    const appointments=await listMarketplaceAppointments(session.session.access_token);
    return NextResponse.json({appointments,notice:"Appointment summaries only; confirmations, reminders and visits remain in the verified provider portal."},{headers:{"Cache-Control":"no-store"}});
  }catch{return error("Scheduling connection unavailable.",503);}
}
