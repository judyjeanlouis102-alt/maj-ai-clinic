"use client";
import {useState,useRef,useEffect} from "react";
import type {NoteSections} from "@/lib/clinical-note";
import {emptyNote,sections} from "@/lib/clinical-note";
import styles from "./scribe.module.css";

type Encounter={id:string;patient_label:string;encounter_at:string};
type Saved={id:string;note:NoteSections;created_at:string;status:string};
async function api(body:Record<string,unknown>){
 const res=await fetch("/api/clinical-scribe",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
 const data=await res.json();if(!res.ok)throw new Error(data.error||"Request unavailable.");return data;
}
export default function ClinicalScribe(){
 const [stage,setStage]=useState<"signin"|"mfa"|"work">("signin");
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[code,setCode]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [encounters,setEncounters]=useState<Encounter[]>([]),[id,setId]=useState(""),[history,setHistory]=useState<Saved[]>([]);
 const [note,setNote]=useState<NoteSections>(emptyNote),[reviewed,setReviewed]=useState(false),[dictation,setDictation]=useState(false);
 const [consent,setConsent]=useState(false),[recording,setRecording]=useState(false),[audio,setAudio]=useState<Blob|null>(null),[transcript,setTranscript]=useState(""),[destination,setDestination]=useState<keyof NoteSections>("subjective");
 const recorder=useRef<MediaRecorder|null>(null), stream=useRef<MediaStream|null>(null), timer=useRef<ReturnType<typeof setTimeout>|null>(null),discard=useRef(false),requestId=useRef("");
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;discard.current=true;if(timer.current)clearTimeout(timer.current);if(recorder.current?.state==="recording")recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());};},[]);
 function clearAudio(){discard.current=true;if(timer.current)clearTimeout(timer.current);if(recorder.current?.state==="recording")recorder.current.stop();stream.current?.getTracks().forEach(t=>t.stop());setRecording(false);setAudio(null);setTranscript("");setConsent(false);}
 function resetNote(){setNote(emptyNote());setReviewed(false);requestId.current="";clearAudio();}
 async function run(action:()=>Promise<void>){setBusy(true);setMessage("");try{await action();}catch(e){setMessage(e instanceof Error?e.message:"Request unavailable.");}finally{setBusy(false);}}
 async function load(){const result=await api({action:"encounters"});setEncounters(result.encounters||[]);setDictation(result.dictation===true);setStage("work");}
 async function selectEncounter(value:string){
  if((Object.values(note).some(Boolean)||audio||transcript||recording)&&!window.confirm("Discard unsaved documentation and recording?"))return;
  resetNote();setId("");setHistory([]);if(!value)return;
  await run(async()=>{const result=await api({action:"history",encounter:value});setHistory(result.notes||[]);setId(value);});
 }
 async function start(){
  if(!consent||!id||!dictation||busy)return;
  setMessage("");setBusy(true);setAudio(null);setTranscript("");discard.current=false;
  let local:MediaStream|undefined;
  try{
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw new Error("This browser does not support secure microphone recording.");
   const type=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(t=>MediaRecorder.isTypeSupported(t));
   if(!type)throw new Error("No supported recording format on this device.");
   local=await navigator.mediaDevices.getUserMedia({audio:true});if(!mounted.current){local.getTracks().forEach(t=>t.stop());return;}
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
 <button className={styles.button} disabled={busy}>{busy?"Please wait":stage==="signin"?"Sign in":"Verify and open workspace"}</button></form><p>Accounts and MFA must be provisioned by your clinic administrator. No public registration.</p></section>:<>
 <section className={styles.card}><div className={styles.top}><h2>Assigned encounters</h2><button disabled={busy} onClick={()=>{clearAudio();resetNote();setHistory([]);setEncounters([]);setId("");setStage("signin");void run(async()=>{await api({action:"sign-out"});});}}>Sign out</button></div>
 <label>Patient encounter<select value={id} disabled={busy||recording} onChange={e=>void selectEncounter(e.target.value)}><option value="">Select encounter</option>{encounters.map(e=><option key={e.id} value={e.id}>{e.patient_label} · {new Date(e.encounter_at).toLocaleString()}</option>)}</select></label>
 {!encounters.length&&<p>No assigned encounters. Contact your clinic administrator.</p>}</section>
 {id&&<div className={styles.grid}><section className={styles.card}><h2>Voice dictation</h2><p>Record clinician dictation, stop, then submit for transcription. Review every word before adding it to the note.</p>
 {!dictation?<p className={styles.notice}>Transcription disabled until vendor approval.</p>:<><label className={styles.check}><input type="checkbox" checked={consent} disabled={recording||busy||!!audio} onChange={e=>setConsent(e.target.checked)}/>I confirm applicable patient permission and clinic recording policy.</label>
 <div className={styles.actions}><button className={styles.button} disabled={busy||recording||!consent||!!audio} onClick={()=>void start()}>Start recording</button><button disabled={!recording} onClick={()=>recorder.current?.stop()}>Stop recording</button><button disabled={busy||(!recording&&!audio&&!transcript)} onClick={clearAudio}>Discard</button></div>
 <p role="status">{recording?"Recording · maximum 3 minutes":audio?"Recording ready for transcription":"Microphone off"}</p>
 <button className={styles.button} disabled={!audio||!consent||busy||recording} onClick={()=>void run(async()=>{const current=audio!;const res=await fetch("/api/clinical-scribe/transcribe",{method:"POST",headers:{"Content-Type":current.type,"X-MAJ-Encounter":id,"X-MAJ-Dictation-Consent":"confirmed"},body:current,cache:"no-store"});const result=await res.json();if(!res.ok)throw new Error(result.error||"Transcription unavailable.");setTranscript(result.text);setAudio(null);setConsent(false);})}>Transcribe recording</button>
 {transcript&&<><label>Review and correct transcript<textarea value={transcript} maxLength={48000} onChange={e=>setTranscript(e.target.value)}/></label><label>Add to section<select value={destination} onChange={e=>setDestination(e.target.value as keyof NoteSections)}>{sections.map(s=><option key={s}>{s}</option>)}</select></label><button disabled={busy||(!transcript.trim())||note[destination].length+transcript.length+1>12000} onClick={()=>{edit(destination,[note[destination],transcript].filter(Boolean).join("\n"));setTranscript("");}}>Add reviewed text</button></>}</>}
 </section><section className={styles.card}><h2>SOAP documentation</h2><p>Document only observed or reported facts. Explicitly identify unavailable information; never invent findings.</p>
 {sections.map(key=><label key={key}>{key[0].toUpperCase()+key.slice(1)}<textarea disabled={busy} maxLength={12000} value={note[key]} onChange={e=>edit(key,e.target.value)}/></label>)}
 <label className={styles.check}><input type="checkbox" checked={reviewed} disabled={busy} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the complete note for accuracy. This is an unsigned clinical draft.</label>
 <button className={styles.button} disabled={busy||recording||!reviewed||sections.some(k=>!note[k].trim())} onClick={()=>void run(async()=>{requestId.current||=crypto.randomUUID();await api({action:"save",encounter:id,note,reviewed:true,requestId:requestId.current});setMessage("Reviewed unsigned note saved.");setNote(emptyNote());setReviewed(false);requestId.current="";const result=await api({action:"history",encounter:id});setHistory(result.notes||[]);})}>Save reviewed note</button>
 </section><section className={styles.card}><h2>Documentation history</h2>{history.length?history.map(n=><details key={n.id}><summary>{new Date(n.created_at).toLocaleString()} · Reviewed / unsigned</summary>{sections.map(k=><p key={k}><strong>{k}: </strong>{n.note[k]}</p>)}</details>):<p>No saved notes.</p>}</section></div>}
 </>}
 </>;
}
