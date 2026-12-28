"use client";
import {useRef,useState} from "react";
import {refillSources,refillReasons,reviewChecks,type RefillStatus,type DecisionReason} from "@/lib/refill-workflow";
import styles from "./scribe.module.css";
type RefillRecord={id:string;medication_snapshot:{name:string;strength:string;directions:string};pharmacy_snapshot:{label:string};source:string;reason:string;status:RefillStatus;history:{outcome:string;reason:string;review_note:string|null;created_at:string}[]};
type Queue={canReview:boolean;medications:{id:string;name:string;strength:string;directions:string}[];pharmacies:{id:string;label:string}[];requests:RefillRecord[]};
async function api(encounter:string,input:Record<string,unknown>){
 const res=await fetch("/api/clinical-scribe/refills",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...input,encounter}),cache:"no-store"});
 const data=await res.json();if(!res.ok)throw new Error(data.error||"Refill access unavailable.");return data;
}
export default function ClinicalRefills({encounter}:{encounter:string}){
 const [queue,setQueue]=useState<Queue|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[med,setMed]=useState(""),[pharmacy,setPharmacy]=useState(""),[source,setSource]=useState<string>(refillSources[0]),[reason,setReason]=useState<string>(refillReasons[0]),[selected,setSelected]=useState(""),[checks,setChecks]=useState<boolean[]>(reviewChecks.map(()=>false)),[note,setNote]=useState(""),[followup,setFollowup]=useState<DecisionReason>("Needs updated visit or monitoring"),[attest,setAttest]=useState(false);
 const requestId=useRef(""),lock=useRef(false);
 const row=queue?.requests.find(r=>r.id===selected);
 async function refresh(){const data=await api(encounter,{action:"list"});setQueue(data);setSelected(s=>data.requests.some((r:RefillRecord)=>r.id===s)?s:"");}
 async function run(action:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setMessage("");try{await action();}catch(e){setMessage((e instanceof Error?e.message:"Request unavailable.")+" Refresh before retrying.");}finally{setBusy(false);lock.current=false;}}
 function resetReview(){setChecks(reviewChecks.map(()=>false));setNote("");setFollowup("Needs updated visit or monitoring");}
 function changeInput(){requestId.current="";setAttest(false);}
 function move(to:RefillStatus,why:DecisionReason){if(!row||!note.trim())return;void run(async()=>{await api(encounter,{action:"transition",refill:row.id,expected:row.status,to,reason:why,note,checks});resetReview();await refresh();setMessage("Review status recorded. No prescription has been created or sent.");});}
 return <section className={styles.card}><div className={styles.top}><h2>Medication Refills · assigned encounter</h2><button disabled={busy} onClick={()=>void run(refresh)}>{queue?"Refresh refill queue":"Load refill queue"}</button></div>
 <p>Administrative renewal intake for an existing verified non-controlled medication only. This does not perform clinical checks, write or transmit prescriptions, or verify pharmacy acceptance. Use your approved chart and prescribing system; no urgent patient requests should wait for this queue.</p>
 {message&&<p role="status" className={styles.notice}>{message}</p>}
 {queue&&<><div className={styles.grid}><div><h3>New request</h3>
 {!queue.medications.length&&<p>No active verified medications for this assigned patient. Contact clinic administration for approved chart reconciliation.</p>}
 <form onSubmit={e=>{e.preventDefault();if(!attest||!med||!pharmacy)return;void run(async()=>{requestId.current||=crypto.randomUUID();const result=await api(encounter,{action:"create",medication:med,pharmacy,source,reason,requestId:requestId.current});requestId.current="";setMed("");setPharmacy("");setAttest(false);await refresh();setSelected(result.id);resetReview();setMessage("Refill request recorded for review; nothing sent.");});}}>
 <label>Existing verified medication<select required value={med} disabled={busy} onChange={e=>{changeInput();setMed(e.target.value);}}><option value="">Select existing medication</option>{queue.medications.map(m=><option key={m.id} value={m.id}>{m.name} · {m.strength}</option>)}</select></label>
 {med&&<p>Existing chart directions: {queue.medications.find(m=>m.id===med)?.directions}</p>}
 <label>Verified pharmacy<select required value={pharmacy} disabled={busy} onChange={e=>{changeInput();setPharmacy(e.target.value);}}><option value="">Select pharmacy</option>{queue.pharmacies.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
 <label>Request source<select value={source} disabled={busy} onChange={e=>{changeInput();setSource(e.target.value);}}>{refillSources.map(s=><option key={s}>{s}</option>)}</select></label><label>Request reason<select value={reason} disabled={busy} onChange={e=>{changeInput();setReason(e.target.value);}}>{refillReasons.map(r=><option key={r}>{r}</option>)}</select></label>
 <label className={styles.check}><input type="checkbox" checked={attest} disabled={busy} onChange={e=>setAttest(e.target.checked)}/>I verified this is an administrative request for the assigned patient, not a new prescription.</label>
 <button className={styles.button} disabled={busy||!med||!pharmacy||!attest}>Save refill request</button></form></div><div><h3>Encounter refill inbox</h3>
 {queue.requests.length?queue.requests.map(r=><div className={styles.visitQueueRow} key={r.id}><span>{r.medication_snapshot.name} · {r.status}</span><button aria-pressed={selected===r.id} disabled={busy} onClick={()=>{setSelected(r.id);resetReview();}}>Review request</button></div>):<p>No requests for this encounter.</p>}</div></div>
 {row&&<div className={styles.card}><div className={styles.top}><h3>{row.medication_snapshot.name} · {row.medication_snapshot.strength}</h3><span className={styles.flag}>{row.status}</span></div><p>Existing chart directions: {row.medication_snapshot.directions}</p><p>Requested pharmacy: {row.pharmacy_snapshot.label} · {row.source} · {row.reason}</p>
 {!queue.canReview?<p className={styles.notice}>An independently verified authorized prescriber must complete the review.</p>:!["Closed","Not approved"].includes(row.status)&&<>
 <label>Clinician review or outcome note<textarea disabled={busy} value={note} maxLength={2000} onChange={e=>setNote(e.target.value)} placeholder="Document the actual review or reason for follow-up. Do not create new prescribing directions here."/></label>
 {row.status==="Requested"||row.status==="Follow-up required"?<div className={styles.actions}><button className={styles.button} disabled={busy||!note.trim()} onClick={()=>move("In review","Review started")}>Start or resume review</button><button disabled={busy||!note.trim()} onClick={()=>move("Closed","Request withdrawn")}>Close withdrawn request</button></div>:null}
 {row.status==="In review"&&<><p>Attest to checks actually completed in the approved clinical chart. This is not automated medication safety validation.</p>{reviewChecks.map((c,i)=><label className={styles.check} key={c}><input type="checkbox" disabled={busy} checked={checks[i]} onChange={e=>setChecks(values=>values.map((v,n)=>n===i?e.target.checked:v))}/>{c}</label>)}<button className={styles.button} disabled={busy||!note.trim()||!checks.every(Boolean)} onClick={()=>move("Ready for prescriber handoff","Clinician review complete")}>Mark ready for separate prescribing review</button>
 <label>Follow-up reason<select disabled={busy} value={followup} onChange={e=>setFollowup(e.target.value as DecisionReason)}>{["Needs updated visit or monitoring","Medication reconciliation needed","Pharmacy needs clarification"].map(r=><option key={r}>{r}</option>)}</select></label><div className={styles.actions}><button disabled={busy||!note.trim()} onClick={()=>move("Follow-up required",followup)}>Require follow-up</button><button disabled={busy||!note.trim()} onClick={()=>move("Not approved","Not appropriate for renewal")}>Mark not approved</button></div></>}
 {row.status==="Ready for prescriber handoff"&&<><p className={styles.notice}>Proceed only in a separately approved prescribing system. This status is not a signed prescription or evidence of pharmacy receipt.</p><button disabled={busy||!note.trim()} onClick={()=>move("Closed","Handoff closed in practice workflow")}>Close administrative handoff</button></>}
 </>}
 <h3>Request history</h3>{row.history.map((h,i)=><details key={i}><summary>{new Date(h.created_at).toLocaleString()} · {h.outcome}</summary><p>{h.reason}</p>{h.review_note&&<p>{h.review_note}</p>}</details>)}</div>}
 </>}
 </section>;
}
