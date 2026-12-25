"use client";
import Link from "next/link";
import {useState} from "react";
const field={width:"100%",padding:10,border:"1px solid #cbd5e1",borderRadius:8,margin:"6px 0 12px"};
const panel={background:"white",borderRadius:14,padding:22,marginBottom:16};
const button={background:"#14233c",color:"white",padding:"10px 16px",borderRadius:8,margin:"4px"};
export default function BillingWorkspace({enabled}:{enabled:boolean}) {
 const [clinicId,setClinicId]=useState(""),[claimId,setClaimId]=useState(""),[payerId,setPayerId]=useState(""),[transactionId,setTransactionId]=useState("");
 const [payload,setPayload]=useState(""),[transaction,setTransaction]=useState("professionalClaimSubmission"),[confirmation,setConfirmation]=useState("");
 const [result,setResult]=useState<unknown>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function run(action:string){
  if(!enabled||busy)return;
  if(action==="eligibility"&&confirmation!=="CHECK ELIGIBILITY"){setMessage("Type CHECK ELIGIBILITY only if authorized to query the exact member and incur the applicable vendor charge.");return;}
  if(action==="approve"&&confirmation!=="REVIEWED"){setMessage('Type REVIEWED only after independently checking the actual documentation.');return;}
  if(action==="submit"&&confirmation!=="TRANSMIT"){setMessage('Type TRANSMIT to confirm this exact reviewed claim may be sent.');return;}
  setBusy(true);setMessage("");setResult(null);
  try{
   const body={clinicId,claimId,payerId,transaction,transactionId,action,...(action==="draft"?{payload:JSON.parse(payload)}:{}),confirmEligibility:confirmation==="CHECK ELIGIBILITY",confirmReviewed:confirmation==="REVIEWED",confirmTransmit:confirmation==="TRANSMIT"};
   const response=await fetch(action==="list"?"/api/billing/claims?clinicId="+encodeURIComponent(clinicId):"/api/billing/claims",action==="list"?{cache:"no-store"}:{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Operation unavailable.");
   setResult(data);setMessage("Server operation completed. Review the returned status; no payment is guaranteed.");
   if(action==="draft"){setPayload("");if(data.claim?.id)setClaimId(data.claim.id);}
  }catch(e){setMessage(e instanceof Error?e.message:"Operation failed.");}
  finally{setBusy(false);setConfirmation("");}
 }
 return <main style={{background:"#f1f5f9",minHeight:"100vh",padding:"clamp(16px,4vw,44px)",color:"#14233c"}}>
  <div style={{maxWidth:1040,margin:"auto"}}>
   <Link href="/dashboard">← Command Center</Link> · <Link href="/billing/rules">Payer rules lab (synthetic)</Link>
   <header style={{background:"#14233c",color:"white",borderRadius:16,padding:28,margin:"16px 0"}}>
    <p style={{color:"#dfbf79",fontWeight:700}}>MAJ HEALTHCARE OS</p>
    <h1 style={{fontSize:32,fontWeight:700}}>Billing & remittance</h1>
    <p>{enabled?"Authorized billing only. Verify every claim, payer and enrollment.":"Clinical billing is not enabled. This workspace shows the release gates; do not enter patient information."}</p>
   </header>
   {!enabled?<section style={panel}><h2 style={{fontWeight:700,fontSize:24}}>Pending go-live checks</h2><ul style={{lineHeight:2,listStyle:"disc",paddingLeft:22}}><li>Approved clinic membership and active database</li><li>Verified clearinghouse production account and BAA</li><li>Exact provider/payer enrollment</li><li>Independent claim approval and vendor sandbox tests</li><li>835 remittance correlation and actual EFT confirmation</li></ul><Link href="/insurance">Insurance sandbox</Link></section>:
   <>
    <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Clinic ledger</h2><label>Assigned clinic ID<input style={field} value={clinicId} onChange={e=>setClinicId(e.target.value)}/></label><button style={button} disabled={busy} onClick={()=>run("list")}>Load claims</button></section>
    <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Exact enrollment verification</h2><label>Stedi payer ID<input style={field} value={payerId} onChange={e=>setPayerId(e.target.value)}/></label><label>Transaction<select style={field} value={transaction} onChange={e=>setTransaction(e.target.value)}>{["professionalClaimSubmission","claimPayment","claimStatus","eligibilityCheck"].map(x=><option key={x}>{x}</option>)}</select></label><button style={button} disabled={busy} onClick={()=>run("enrollment")}>Verify enrollment</button></section>
    <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Reviewed CMS-1500 data</h2><p>Primary fee-for-service self-subscriber claims only. Use the documented Stedi JSON structure, actual clinical record and charges; do not infer fields.</p><textarea rows={10} aria-label="Reviewed professional claim JSON" style={field} value={payload} onChange={e=>setPayload(e.target.value)}/><button style={button} disabled={busy} onClick={()=>run("draft")}>Save draft (not transmitted)</button></section>
    <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Independent review and clearinghouse actions</h2><label>Internal claim ID<input style={field} value={claimId} onChange={e=>setClaimId(e.target.value)}/></label><label>Explicit review or transmission confirmation<input style={field} value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder="CHECK ELIGIBILITY, REVIEWED or TRANSMIT"/></label><button style={button} disabled={busy} onClick={()=>run("eligibility")}>Check real eligibility (charge may apply)</button><button style={button} disabled={busy} onClick={()=>run("preflight")}>Review payer rules</button><button style={button} disabled={busy} onClick={()=>run("approve")}>Independent review</button><button style={button} disabled={busy} onClick={()=>run("submit")}>Transmit approved claim</button><button style={button} disabled={busy} onClick={()=>run("status")}>Retrieve actual status</button><button style={button} disabled={busy} onClick={()=>run("timeline")}>Retrieve claim history (277CA / 835)</button><label>835 ERA transaction ID<input style={field} value={transactionId} onChange={e=>setTransactionId(e.target.value)}/></label><button style={button} disabled={busy} onClick={()=>run("reconcile")}>Match ERA (not bank confirmation)</button><button style={button} disabled={busy} onClick={()=>run("payment_review")}>Review contract variance</button><button style={button} disabled={busy} onClick={()=>run("appeal_draft")}>Prepare appeal draft</button></section>
   </>}
   {message&&<p role="status" style={panel}>{message}</p>}
   {result!==null&&<pre style={{...panel,overflow:"auto",whiteSpace:"pre-wrap"}}>{JSON.stringify(result,null,2)}</pre>}
  </div>
 </main>;
}

