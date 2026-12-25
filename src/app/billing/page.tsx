import BillingWorkspace from "./workspace";
export const dynamic="force-dynamic";
export default function BillingPage(){
 const enabled=process.env.MAJ_BILLING_LIVE_APPROVED==="true"&&process.env.MAJ_CLINICAL_PROCESSING_APPROVED==="true"&&!!process.env.STEDI_PRODUCTION_API_KEY&&!!process.env.SUPABASE_SERVICE_ROLE_KEY;
 return <BillingWorkspace enabled={enabled}/>;
}
