"use client";
import {useState,useRef,useEffect} from "react";
import type {NoteSections} from "@/lib/clinical-note";
import {emptyNote,sections} from "@/lib/clinical-note";
import styles from "./scribe.module.css";
import ClinicalRefills from "./ClinicalRefills";
import LocalClinicalDictation from "./LocalClinicalDictation";
import {doxyProviderPortal,type VisitStatus} from "@/lib/clinical-visit";

type Encounter={id:string;patient_label:string;encounter_at:string};
type Saved={id:string;note:NoteSections;created_at:string;status:string};
type Visit={status:VisitStatus;room_url:string|null;started_at:string|null;completed_at:string|null};
type HandoffRow={id:string;encounter_id:string;note_id:string;encounter_at:string;created_at:string;status:string};
type HandoffDetail={handoff_id:string;encounter_id:string;note_id:string;encounter_at:string;note:NoteSections;note_status:string;status:string;modality:string};
async function api(body:Record<string,unknown>){
 const res=await fetch("/api/clinical-scribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
 const data=await res.json();if(!res.ok)throw new Error(data.error||"Request unavailable.");return data;
}
export default function ClinicalScribe(){
 const [refills,setRefills]=useState(false);
 const [stage,setStage]=useState<"signin"|"mfa"|"work">("signin");
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[code,setCode]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [encounters,setEncounters]=useState<Encounter[]>([]),[id,setId]=useState(""),[history,setHistory]=useState<Saved[]>([]);
 const [role,setRole]=useState<"clinician"|"billing">("clinician"),[telehealth,setTelehealth]=useState(false),[billingHandoff,setBillingHandoff]=useState(false),[localDictation,setLocalDictation]=useState(false),[localActive,setLocalActive]=useState(false);
 const [visit,setVisit]=useState<Visit|null>(null),[attested,setAttested]=useState(false),[selectedNote,setSelectedNote]=useState(""),[handoffs,setHandoffs]=useState<HandoffRow[]>([]),[handoffDetail,setHandoffDetail]=useState<HandoffDetail|null>(null);
 const [note,setNote]=useState<NoteSections>(emptyNote),[reviewed,setReviewed]=useState(false),[dictation,setDictation]=useState(false);
 const [consent,setConsent]=useState(false),[recording,setRecording]=useState(false),[audio,setAudio]=useState<Blob|null>(null),[transcript,setTranscript]=useState(""),[destination,setDestination]=useState<keyof NoteSections>("subjective");
 const recorder=useRef<MediaRecorder|null>(null), stream=useRef<MediaStream|null>(null), timer=useRef<ReturnType<typeof setTimeout>|null>(null),discard=useRef(false),requestId=useRef("");
 const mounted=useRef(true),recordingToken=useRef(0);
 useEffect(()=>{mounted.current=true;
  const leave=()=>{recordingToken.current++;discard.current=true;if(timer.current)clearTimeout(timer.current);if(recorder.current?.state==="recording")recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());if(mounted.current){setRecording(false);setConsent(false);}};
  const hide=()=>{if(document.hidden)leave();};document.addEventListener("visibilitychange",hide);window.addEventListener("pagehide",leave);
  return()=>{mounted.current=false;leave();document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",leave);};
 },[]);
 function clearAudio(){recordingToken.current++;discard.current=true;if(timer.current)clearTimeout(timer.current);if(recorder.current?.state==="recording")recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());setRecording(false);setAudio(null);setTranscript("");setConsent(false);}
 function resetNote(){setNote(emptyNote());setReviewed(false);requestId.current="";clearAudio();}
 async function run(action:()=>Promise<void>){setBusy(true);setMessage("");try{await action();}catch(e){setMessage(e instanceof Error?e.message:"Request unavailable.");}finally{setBusy(false);}}
 async function load(){const result=await api({action:"encounters"});setRole(result.role==="billing"?"billing":"clinician");setHandoffs(result.handoffs||[]);setEncounters(result.encounters||[]);setDictation(result.dictation===true);setLocalDictation(result.localDictation===true);setTelehealth(result.telehealth===true);setBillingHandoff(result.billingHandoff===true);setRefills(result.refills===true);setStage("work");}
 async function readVisit(encounter:string){try{const result=await api({action:"visit-read",encounter});setVisit(result.visit);}catch{setVisit(null);}}
 function signOut(){clearAudio();resetNote();setHistory([]);setEncounters([]);setVisit(null);setHandoffs([]);setHandoffDetail(null);setSelectedNote("");setId("");setStage("signin");void run(async()=>{await api({action:"sign-out"});});}
 async function selectEncounter(value:string){
  if((Object.values(note).some(Boolean)||audio||transcript||recording)&&!window.confirm("Discard unsaved documentation and recording?"))return;
  resetNote();setId("");setHistory([]);setVisit(null);setAttested(false);setSelectedNote("");if(!value)return;
  await run(async()=>{const result=await api({action:"history",encounter:value});setHistory(result.notes||[]);setId(value);if(telehealth)await readVisit(value);});
 }
 async function start(){
  if(!consent||!id||!dictation||busy)return;
  setMessage("");setBusy(true);setAudio(null);setTranscript("");discard.current=false;
  let local:MediaStream|undefined;const token=++recordingToken.current;
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw new Error("This browser does not support secure microphone recording.");
   const type=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(t=>MediaRecorder.isTypeSupported(t));
   if(!type)throw new Error("No supported recording format on this device.");
   local=await navigator.mediaDevices.getUserMedia({audio:true});if(!mounted.current||recordingToken.current!==token||document.hidden){local.getTracks().forEach(t=>t.stop());return;}
   stream.current=local;const r=new MediaRecorder(local,{mimeType:type,audioBitsPerSecond:64000});recorder.current=r;
   const parts:Blob[]=[];let bytes=0;
   r.ondataavailable=e=>{if(discard.current)return;bytes+=e.data.size;if(bytes>8*1024*1024){discard.current=true;if(r.state==="recording")r.stop();setMessage("Recording size limit reached. Record a shorter segment.");return;}if(e.data.size)parts.push(e.data);};
   r.onstop=()=>{if(timer.current)clearTimeout(timer.current);local?.getTracks().forEach(t=>t.stop());if(!mounted.current)return;setRecording(false);if(!discard.current&&parts.length)setAudio(new Blob(parts,{type:r.mimeType}));};
   r.onerror=()=>{discard.current=true;local?.getTracks().forEach(t=>t.stop());setRecording(false);setMessage("Recording was interrupted.");};
   r.start(1000);setRecording(true);timer.current=setTimeout(()=>{if(r.state==="recording")r.stop();},180000);
  }catch(e){local?.getTracks().forEach(t=>t.stop());setMessage(e instanceof Error?e.message:"Microphone unavailable.");}finally{setBusy(false);}
 }
 function edit(key:keyof NoteSections,value:string){setNote(n=>({...n,[key]:value}));setReviewed(false);requestId.current="";}
 return <>
 <p className={styles.sub}>Private clinician workspace · assigned encounters only</p>
 {message&&<p role="status" className={styles.notice}>{message}</p>}
 {stage!=="work"?<section className={styles.card}><h2>{stage==="signin"?"Staff sign-in":"Verify your authenticator"}</h2>
 <form onSubmit={e=>{e.preventDefault();void run(async()=>{if(stage==="signin"){try{await api({action:"sign-in",email,password});setStage("mfa");}finally{setPassword("");}}else{try{await api({action:"verify",code});await load();}finally{setCode("");}}});}}>
 {stage==="signin"?<><label>Clinic email<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label></>:<label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={code} onChange={e=>setCode(e.target.value)}/></label>}
 <button className={styles.button} disabled={busy}>{busy?"Please wait":stage==="signin"?"Sign in":"Verify and open workspace"}</button></form><p>Accounts and MFA must be provisioned by your clinic administrator. No public registration.</p></section>:role==="billing"?<section className={styles.card}><div className={styles.top}><h2>Telehealth billing review queue</h2><button disabled={busy} onClick={signOut}>Sign out</button></div><p>Reviewed unsigned notes linked to clinician-completed visits. This is a preparation queue, not submitted claims.</p>
 <button disabled={busy} onClick={()=>void run(async()=>{const result=await api({action:"billing-list"});setHandoffs(result.handoffs||[]);setHandoffDetail(null);})}>Refresh queue</button>
 {handoffs.length?handoffs.map(h=><div className={styles.visitQueueRow} key={h.id}><span>{new Date(h.encounter_at).toLocaleString()} · Telehealth · Review required</span><button disabled={busy} onClick={()=>void run(async()=>{setHandoffDetail(null);const result=await api({action:"billing-read",handoff:h.id});setHandoffDetail(result.handoff);})}>Review linked note</button></div>):<p>No assigned billing handoffs.</p>}
 {handoffDetail&&<article><h3>Linked encounter · {handoffDetail.encounter_id}</h3>{sections.map(k=><p key={k}><strong>{k}: </strong>{handoffDetail.note[k]}</p>)}<div className={styles.notice}>Unsigned clinical note. Verify signed documentation, patient and exact payer/plan, eligibility, authorization, service codes, modality, place of service, modifiers and enrollment before creating a claim. No claim was submitted.</div></article>}</section>:<>
 <section className={styles.card}><div className={styles.top}><h2>Assigned encounters</h2><button disabled={busy} onClick={signOut}>Sign out</button></div>
 <label>Patient encounter<select value={id} disabled={busy||recording||localActive} onChange={e=>void selectEncounter(e.target.value)}><option value="">Select encounter</option>{encounters.map(e=><option key={e.id} value={e.id}>{e.patient_label} · {new Date(e.encounter_at).toLocaleString()}</option>)}</select></label>
 {!encounters.length&&<p>No assigned encounters. Contact your clinic administrator.</p>}</section>
 {id&&telehealth&&<section className={styles.card}><div className={styles.top}><h2>Telehealth · assigned encounter</h2><span className={styles.flag}>{visit?visit.status.replaceAll("_"," "):"No approved virtual visit"}</span></div>
 {visit?<><p>Open the approved provider video portal in a separate window. Keep this encounter open to document or dictate; verify the patient in the waiting room. Status below is clinician-reported, not verified by the video vendor.</p>
 {visit.room_url&&<div className={styles.actions}><a className={styles.button} href={doxyProviderPortal} target="_blank" rel="noopener noreferrer">Open provider video portal</a><button disabled={busy} onClick={async()=>{try{await navigator.clipboard.writeText(visit.room_url!);setMessage("Approved waiting-room link copied. Share only through your clinic-approved private invitation channel.");}catch{setMessage("Clipboard unavailable. Use your approved video portal to invite the verified patient.");}}}>Copy approved patient room link</button></div>}
 {visit.status==="not_started"&&<><label className={styles.check}><input type="checkbox" checked={attested} disabled={busy} onChange={e=>setAttested(e.target.checked)}/>I verified the patient&apos;s identity, location, applicable consent, and the correct video room in accordance with clinic policy.</label><button className={styles.button} disabled={busy||!visit.room_url||!attested} onClick={()=>void run(async()=>{const result=await api({action:"visit-start",encounter:id,attested:true});setVisit(result.visit);})}>Mark consultation started</button></>}
 {visit.status==="clinician_started"&&<button className={styles.button} disabled={busy||recording||localActive} onClick={()=>void run(async()=>{const result=await api({action:"visit-complete",encounter:id});setVisit(result.visit);})}>Mark consultation completed</button>}
 {visit.status==="clinician_completed"&&<p>Consultation marked complete. Review and save your note, then create the linked billing-review handoff.</p>}
 {!visit.room_url&&visit.status!=="clinician_completed"&&<p className={styles.notice}>No active approved provider room. Contact clinic administration.</p>}</>:<p>This encounter has not been provisioned for virtual care. No video link is generated.</p>}</section>}
 {id&&refills&&<ClinicalRefills key={id} encounter={id}/>}
 {id&&<div className={styles.grid}><section className={styles.card}><h2>Voice dictation</h2><p>Record clinician dictation, stop, then submit for approved transcription. Review every word before adding it. Do not record a patient conversation without required consent; use a headset and pause/mute the video call if needed.</p>
 {!dictation?<p className={styles.notice}>Transcription disabled until vendor approval.</p>:<><label className={styles.check}><input type="checkbox" checked={consent} disabled={recording||busy||!!audio} onChange={e=>setConsent(e.target.checked)}/>I confirm applicable patient permission and clinic recording policy.</label>
 <div className={styles.actions}><button className={styles.button} disabled={busy||recording||localActive||!consent||!!audio} onClick={()=>void start()}>Start recording</button><button disabled={!recording} onClick={()=>recorder.current?.stop()}>Stop recording</button><button disabled={busy||(!recording&&!audio&&!transcript)} onClick={clearAudio}>Discard</button></div>
 <p role="status">{recording?"Recording · maximum 3 minutes":audio?"Recording ready for transcription":"Microphone off"}</p>
 <button className={styles.button} disabled={!audio||!consent||busy||recording} onClick={()=>void run(async()=>{const current=audio!;const res=await fetch("/api/clinical-scribe/transcribe",{method:"POST",headers:{"Content-Type":current.type,"X-MAJ-Encounter":id,"X-MAJ-Dictation-Consent":"confirmed"},body:current,cache:"no-store"});const result=await res.json();if(!res.ok)throw new Error(result.error||"Transcription unavailable.");setTranscript(result.text);setAudio(null);setConsent(false);})}>Transcribe recording</button>
 {transcript&&<><label>Review and correct transcript<textarea value={transcript} maxLength={48000} onChange={e=>setTranscript(e.target.value)}/></label><label>Add to section<select value={destination} onChange={e=>setDestination(e.target.value as keyof NoteSections)}>{sections.map(s=><option key={s}>{s}</option>)}</select></label><button disabled={busy||(!transcript.trim())||note[destination].length+transcript.length+1>12000} onClick={()=>{edit(destination,[note[destination],transcript].filter(Boolean).join("\n"));setTranscript("");}}>Add reviewed text</button></>}</>}
 {localDictation&&<LocalClinicalDictation key={id} encounter={id} busy={busy||recording||!!audio||!!transcript} note={note} onActive={setLocalActive} authorize={async encounter=>{await api({action:"local-dictation-authorize",encounter,consent:true});}} onAdd={(dest,text)=>edit(dest,[note[dest],text].filter(Boolean).join("\n"))}/>}
 </section><section className={styles.card}><h2>SOAP documentation</h2><p>Document only observed or reported facts. Explicitly identify unavailable information; never invent findings.</p>
 {sections.map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<textarea disabled={busy} maxLength={12000} value={note[key]} onChange={e=>edit(key,e.target.value)}/></label>)}
 <label className={styles.check}><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the complete note for accuracy. This is an unsigned clinical draft.</label>
 <button className={styles.button} disabled={busy||recording||localActive||!reviewed||sections.some(k=>!note[k].trim())} onClick={()=>void run(async()=>{requestId.current||=crypto.randomUUID();await api({action:"save",encounter:id,note,reviewed:true,requestId:requestId.current});setMessage("Reviewed unsigned note saved.");setNote(emptyNote());setReviewed(false);requestId.current="";const result=await api({action:"history",encounter:id});setHistory(result.notes||[]);})}>Save reviewed note</button>
 </section><section className={styles.card}><h2>Documentation history</h2>{history.length?history.map(n=><details key={n.id}><summary>{new Date(n.created_at).toLocaleString()} · Reviewed / unsigned</summary>{sections.map(k=><p key={k}><strong>{k}: </strong>{n.note[k]}</p>)}</details>):<p>No saved notes.</p>}
 {billingHandoff&&visit?.status==="clinician_completed"&&<><h3>Linked billing review</h3><p>Choose a reviewed unsigned note for this visit. No codes are inferred and no insurance claim is submitted.</p><label>Saved note<select value={selectedNote} disabled={busy} onChange={e=>setSelectedNote(e.target.value)}><option value="">Select a reviewed note</option>{history.map(n=><option key={n.id} value={n.id}>{new Date(n.created_at).toLocaleString()} · unsigned</option>)}</select></label><button className={styles.button} disabled={busy||!selectedNote} onClick={()=>void run(async()=>{await api({action:"billing-handoff",encounter:id,noteId:selectedNote});setMessage("Linked billing-review packet is ready for authorized billing staff. No claim was transmitted.");})}>Create billing review packet</button></>}
 </section></div>}
 </>}
 </>;
}

