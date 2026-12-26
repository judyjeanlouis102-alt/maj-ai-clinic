"use client";
import {useEffect,useRef,useState} from "react";
import {readSpeechResults,type SpeechResultEventLike} from "@/lib/practice-dictation";
import {sections,type NoteSections} from "@/lib/clinical-note";
import styles from "./scribe.module.css";

type Engine={processLocally?:boolean;lang:string;continuous:boolean;interimResults:boolean;
 onresult:((e:SpeechResultEventLike)=>void)|null;onerror:(()=>void)|null;onend:(()=>void)|null;onstart:(()=>void)|null;start():void;stop():void;abort():void};
type Constructor={new():Engine;available?(options:{langs:string[];processLocally:boolean}):Promise<string>};
const engine=()=>{const w=window as unknown as {SpeechRecognition?:Constructor;webkitSpeechRecognition?:Constructor};return w.SpeechRecognition||w.webkitSpeechRecognition;};
export default function LocalClinicalDictation({encounter,busy,note,onAdd,onActive,authorize}:{encounter:string;busy:boolean;note:NoteSections;onAdd:(key:keyof NoteSections,text:string)=>void;onActive:(active:boolean)=>void;authorize:(id:string)=>Promise<void>}){
 const [availability,setAvailability]=useState<"checking"|"ready"|"unavailable">("checking"),[consent,setConsent]=useState(false),[active,setActive]=useState(false),[transcript,setTranscript]=useState(""),[dest,setDest]=useState<keyof NoteSections>("subjective"),[message,setMessage]=useState("");
 const ref=useRef<Engine|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),epoch=useRef(0),alive=useRef(true),notify=useRef(onActive);notify.current=onActive;
 function cleanup(){epoch.current++;if(timer.current)clearTimeout(timer.current);timer.current=null;const r=ref.current;ref.current=null;if(r){r.onstart=r.onend=r.onerror=r.onresult=null;try{r.abort();}catch{}}}
 useEffect(()=>{
  alive.current=true;const ctor=engine();
  if(ctor?.available){ctor.available({langs:["en-US"],processLocally:true}).then(v=>{if(alive.current)setAvailability(v==="available"?"ready":"unavailable");}).catch(()=>{if(alive.current)setAvailability("unavailable");});}else setAvailability("unavailable");
  const leave=()=>{cleanup();if(alive.current){setActive(false);setConsent(false);notify.current(false);}};
  const hide=()=>{if(document.hidden)leave();};document.addEventListener("visibilitychange",hide);window.addEventListener("pagehide",leave);
  return()=>{alive.current=false;cleanup();notify.current(false);document.removeEventListener("visibilitychange",hide);window.removeEventListener("pagehide",leave);};
 },[]);
 function finish(message:string){cleanup();setActive(false);setConsent(false);notify.current(false);setMessage(message);}
 async function start(){
  if(active||busy||!consent||availability!=="ready"||transcript.trim())return;
  const ctor=engine();if(!ctor?.available)return;
  cleanup();const token=epoch.current;setActive(true);notify.current(true);setMessage("Checking local-only authorization…");
  try{
   if(await ctor.available({langs:["en-US"],processLocally:true})!=="available")throw Error();
   await authorize(encounter);
   if(!alive.current||epoch.current!==token)return;
   const r=new ctor();if(!("processLocally" in r))throw Error();r.processLocally=true;if(r.processLocally!==true)throw Error();
   r.lang="en-US";r.continuous=true;r.interimResults=false;ref.current=r;
   const current=()=>alive.current&&epoch.current===token&&ref.current===r;
   r.onresult=e=>{if(!current())return;const text=readSpeechResults(e).final;setTranscript(text.slice(0,12000));if(text.length>=12000)finish("Transcript limit reached. Review the retained text.");};
   r.onstart=()=>{if(!current())return;setMessage("Listening locally. No cloud fallback.");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{try{r.stop();}catch{finish("Recording stopped.");}timer.current=setTimeout(()=>{if(current())finish("Recording stopped.");},3000);},90000);};
   r.onerror=()=>{if(current())finish("Local recognition failed. Type instead; no cloud fallback.");};
   r.onend=()=>{if(current())finish("Dictation stopped. Review the transcript before adding it.");};
   timer.current=setTimeout(()=>{if(current())finish("Microphone did not start.");},15000);r.start();
  }catch{if(alive.current&&epoch.current===token)finish("Local dictation unavailable or unauthorized. Type instead.");}
 }
 return <div className={styles.card}><h3>On-device clinical dictation</h3><p>Requires an independently approved managed device and installed English speech pack. No remote recognition fallback. Use only clinician dictation, not ambient patient recording, unless separately consented and approved.</p>
 {availability!=="ready"?<p className={styles.notice}>{availability==="checking"?"Checking on-device support…":"On-device English recognition unavailable. Use typed notes or separately approved transcription."}</p>:<>
 <label className={styles.check}><input type="checkbox" checked={consent} disabled={active||busy} onChange={e=>setConsent(e.target.checked)}/>I confirm applicable consent, private setting and clinic-approved on-device use.</label><div className={styles.actions}><button className={styles.button} disabled={busy||active||!consent||!!transcript.trim()} onClick={()=>void start()}>Start on-device dictation</button><button disabled={!active} onClick={()=>finish("Stopped. Review final words.")}>Stop local dictation</button></div>
 {message&&<p role="status">{message}</p>}
 {transcript&&<><label>Review local transcript<textarea disabled={active||busy} maxLength={12000} value={transcript} onChange={e=>setTranscript(e.target.value)}/></label><label>SOAP section<select value={dest} disabled={active||busy} onChange={e=>setDest(e.target.value as keyof NoteSections)}>{sections.map(k=><option key={k}>{k}</option>)}</select></label><div className={styles.actions}><button disabled={active||busy||!transcript.trim()||note[dest].length+transcript.trim().length+1>12000} onClick={()=>{onAdd(dest,transcript.trim());setTranscript("");setConsent(false);}}>Add reviewed text</button><button disabled={active||busy} onClick={()=>{setTranscript("");setConsent(false);}}>Discard transcript</button></div></>}
 </>}
 </div>;
}
