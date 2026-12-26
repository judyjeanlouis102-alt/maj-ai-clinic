"use client";
import {useEffect,useRef,useState} from "react";
import {formatPracticeDictation,MAX_TRANSCRIPT,missingVoiceSections,noteSections,practiceNoteText,practiceScript,readSpeechResults,speechErrorMessage,type SpeechResultEventLike,type VoiceNote,type VoiceTarget} from "@/lib/practice-dictation";
import styles from "./ClinicWorkspace.module.css";

interface SpeechEngine {
  lang:string;continuous:boolean;interimResults:boolean;maxAlternatives:number;processLocally?:boolean;
  onstart:(()=>void)|null;onresult:((event:SpeechResultEventLike)=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;
  start():void;stop():void;abort():void;
}
type Availability="available"|"downloadable"|"downloading"|"unavailable";
interface SpeechEngineConstructor {
  new():SpeechEngine;
  available?(options:{langs:string[];processLocally:boolean}):Promise<Availability>;
  install?(options:{langs:string[];processLocally:boolean}):Promise<boolean>;
}
const getEngine=()=>{const w=window as unknown as {SpeechRecognition?:SpeechEngineConstructor;webkitSpeechRecognition?:SpeechEngineConstructor};return w.SpeechRecognition||w.webkitSpeechRecognition;};
type Stage="idle"|"starting"|"listening"|"stopping";
type LocalStatus="checking"|"available"|"downloadable"|"downloading"|"unavailable";
const locale="en-US";

export default function PracticeDictation(){
 const [supported,setSupported]=useState<boolean|null>(null),[local,setLocal]=useState<LocalStatus>("checking");
 const [mode,setMode]=useState<"browser"|"local">("browser"),[consent,setConsent]=useState(false),[browserConsent,setBrowserConsent]=useState(false);
 const [stage,setStage]=useState<Stage>("idle"),[message,setMessage]=useState(""),[transcript,setTranscript]=useState(""),[interim,setInterim]=useState("");
 const [target,setTarget]=useState<VoiceTarget>("All sections"),[note,setNote]=useState<VoiceNote|null>(null),[unassigned,setUnassigned]=useState(""),[destination,setDestination]=useState<VoiceTarget>("Subjective"),[reviewed,setReviewed]=useState(false);
 const instance=useRef<SpeechEngine|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),generation=useRef(0),recordingStage=useRef<Stage>("idle");
 const currentTranscript=useRef("");const active=stage!=="idle";
 const destroy=()=>{generation.current++;if(timer.current)clearTimeout(timer.current);timer.current=null;const engine=instance.current;instance.current=null;if(engine){engine.onstart=null;engine.onresult=null;engine.onerror=null;engine.onend=null;try{engine.abort();}catch{}}recordingStage.current="idle";};
 useEffect(()=>{
  mounted.current=true;let cancelled=false;
  const ctor=getEngine();setSupported(!!ctor);
  if(ctor?.available){ctor.available({langs:[locale],processLocally:true}).then(result=>{
    if(cancelled)return;
    setLocal(result);if(result==="available")setMode("local");
  }).catch(()=>{if(!cancelled)setLocal("unavailable");});}else setLocal("unavailable");
  // Never keep a microphone running when leaving, hiding or resetting the workspace.
  const leave=()=>{destroy();if(mounted.current){setStage("idle");setInterim("");setMessage("Microphone stopped when you left the page.");}};
  const visibility=()=>{if(document.hidden)leave();};
  window.addEventListener("pagehide",leave);document.addEventListener("visibilitychange",visibility);
  return()=>{cancelled=true;mounted.current=false;destroy();window.removeEventListener("pagehide",leave);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 function changeTranscript(value:string){currentTranscript.current=value.slice(0,MAX_TRANSCRIPT);setTranscript(currentTranscript.current);setNote(null);setUnassigned("");setReviewed(false);}
 function clear(){destroy();setStage("idle");setInterim("");changeTranscript("");setMessage("");}
 function changeConsent(value:boolean){setConsent(value);if(!value){setBrowserConsent(false);clear();}}
 async function prepareLocal(){
  const ctor=getEngine();if(!ctor?.install)return;setLocal("downloading");setMessage("Preparing the browser's on-device English speech pack…");
  try{const installed=await ctor.install({langs:[locale],processLocally:true});if(!mounted.current)return;setLocal(installed?"available":"unavailable");if(installed){setMode("local");setMessage("On-device speech is ready.");}else setMessage("On-device speech could not be prepared. You can use browser voice with fictional-only consent or type your text.");}
  catch{if(mounted.current){setLocal("unavailable");setMessage("The on-device language pack is unavailable.");}}
 }
 function start(){
  if(!consent||recordingStage.current!=="idle"||(mode==="browser"&&!browserConsent)||(mode==="local"&&local!=="available"))return;
  if(currentTranscript.current.length>=MAX_TRANSCRIPT){setMessage("Transcript limit reached. Clear or shorten it before recording again.");return;}
  const ctor=getEngine();if(!ctor){setMessage("This browser does not expose speech recognition. Use the microphone on your phone keyboard or type your fictional transcript.");return;}
  destroy();const token=generation.current;const existing=currentTranscript.current;let engine:SpeechEngine;
  try{engine=new ctor();if(mode==="local"){if(!("processLocally" in engine))throw Error("Local processing is unavailable.");engine.processLocally=true;}
   engine.lang=locale;engine.maxAlternatives=1;engine.continuous=true;engine.interimResults=true;instance.current=engine;
  }catch{setMessage("Cannot initialize the selected speech mode. Choose an available mode.");return;}
  const current=()=>mounted.current&&generation.current===token&&instance.current===engine;
  let finalText="",reportedError=false;
  const update=()=>{const next=[existing,finalText].filter(Boolean).join(" ");changeTranscript(next);};
  const stop=()=>{if(current()){recordingStage.current="stopping";setStage("stopping");try{engine.stop();}catch{destroy();setStage("idle");setInterim("");}}};
  engine.onstart=()=>{if(!current())return;recordingStage.current="listening";setStage("listening");setMessage("Listening. Speak your fictional encounter now.");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(stop,90000);};
  engine.onresult=(event)=>{if(!current())return;const results=readSpeechResults(event);if(results.final){finalText=results.final;update();}setInterim(results.interim.slice(0,MAX_TRANSCRIPT));if(currentTranscript.current.length>=MAX_TRANSCRIPT){setMessage("Transcript limit reached. Recording stopped.");reportedError=true;stop();}};
  engine.onerror=(event)=>{if(!current())return;reportedError=true;setMessage(speechErrorMessage(event.error));setInterim("");try{engine.abort();}catch{};if(current()){destroy();setStage("idle");}};
  engine.onend=()=>{if(!current())return;destroy();setStage("idle");setInterim("");if(!reportedError)setMessage(finalText?"Recording ended. Review the transcript, then generate the SOAP note.":"Recording ended with no final words. Start again or type a fictional transcript.");};
  recordingStage.current="starting";setStage("starting");setInterim("");setMessage("Requesting microphone access…");
  try{engine.start();timer.current=setTimeout(()=>{if(current()){destroy();setStage("idle");setInterim("");setMessage("Microphone did not start. Check browser permissions and try again.");}},15000);}
  catch{destroy();setStage("idle");setMessage("Could not start microphone. Check your browser permissions or use typed fictional text.");}
 }
 function stop(){const engine=instance.current;if(!engine)return;recordingStage.current="stopping";setStage("stopping");try{engine.stop();if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{destroy();if(mounted.current){setStage("idle");setInterim("");setMessage("Microphone stopped. Review the final transcript.");}},5000);}catch{destroy();setStage("idle");setInterim("");}}
 function generate(){
  if(!consent||active||!transcript.trim())return;
  try{const formatted=formatPracticeDictation(transcript,target);setNote(formatted.note);setUnassigned(formatted.unassigned);setReviewed(false);setMessage(formatted.unassigned?"Review unassigned words and place them in the correct SOAP section.":"Unsigned fictional SOAP draft generated.");}
  catch(e){setMessage(e instanceof Error?e.message:"Please review your fictional transcript.");}
 }
 const missing=note?missingVoiceSections(note):[];
 const micAllowed=supported===true&&consent&&(mode==="local"?local==="available":browserConsent);
 return <div className={styles.scribeGrid}>
  <section className={styles.panel} aria-label="Practice voice dictation">
   <div className={styles.panelHeader}><div><h2>Voice dictation</h2><p>Speak, review the transcript, then create your SOAP draft.</p></div><span className={styles.status+" "+styles.amber}>Fictional practice</span></div>
   <div className={styles.dictationWarning}><strong>Do not use real patient information.</strong><p>Only dictate fictional practice encounters. No recording or note is saved to MAJClinic. Browser speech mode may send your voice to your browser&apos;s speech provider; it is not approved for patient records.</p></div>
   <label className={styles.dictationCheck}><input type="checkbox" checked={consent} onChange={e=>changeConsent(e.target.checked)}/><span>I will use only fictional information, with no patient identifiers.</span></label>
   <label className={styles.scribeLabel} htmlFor="dictation-mode">Speech recognition</label>
   <select id="dictation-mode" className={styles.dictationSelect} value={mode} disabled={active} onChange={e=>{setMode(e.target.value as "browser"|"local");setMessage("");}}>
    <option value="browser">Browser voice (online service may be used)</option><option value="local" disabled={local==="unavailable"||local==="checking"}>On-device voice {local==="available"?"(ready)":local==="unavailable"?"(unavailable)":""}</option>
   </select>
   {mode==="browser"?<label className={styles.dictationCheck}><input type="checkbox" checked={browserConsent} disabled={!consent||active} onChange={e=>setBrowserConsent(e.target.checked)}/><span>I understand the browser may process my fictional audio through its own speech service.</span></label>:local!=="available"?<button className={styles.outlineButton} disabled={!consent||local==="downloading"} onClick={()=>void prepareLocal()}>{local==="downloading"?"Preparing on-device speech…":"Prepare on-device English speech"}</button>:<p className={styles.muted}>The browser reports that local English recognition is available. Voice stays on this device in this mode.</p>}
   <div className={styles.micPanel}>
    <button className={styles.micButton+" "+(active?styles.micActive:"")} disabled={!active&&!micAllowed||stage==="stopping"} onClick={()=>active?stop():start()} aria-label={active?"Stop recording":"Start recording"}>
      <span className={styles.micGlyph} aria-hidden="true">{active?"■":"🎙"}</span>
      <span>{stage==="listening"?"Stop recording":stage==="starting"?"Cancel microphone":stage==="stopping"?"Stopping…":"Start recording"}</span>
    </button>
    <div><strong>{stage==="listening"?"Listening now":stage==="starting"?"Waiting for microphone":stage==="stopping"?"Finishing dictation":"Microphone off"}</strong><p>{active?"Maximum 90 seconds per recording.":"Select the fictional-use checkbox to begin."}</p></div>
   </div>
   {supported===false&&<p className={styles.dictationWarning}>Voice recognition is not supported in this browser. Use Chrome or your device keyboard microphone in the transcript field.</p>}
   {message&&<div className={styles.feedback} role="status">{message}</div>}
   <label className={styles.scribeLabel} htmlFor="practice-transcript">Fictional transcript</label>
   <textarea className={styles.dictationText} id="practice-transcript" placeholder="Your dictated text appears here. You can also type a fictional encounter." value={transcript} disabled={!consent||active} maxLength={MAX_TRANSCRIPT} onChange={e=>changeTranscript(e.target.value)} rows={7}/>
   {interim&&<p className={styles.interim} aria-live="polite">Hearing: {interim}</p>}
   <div className={styles.dictationCount}>{transcript.length.toLocaleString()} / {MAX_TRANSCRIPT.toLocaleString()} characters</div>
   <details className={styles.dictationHelp}><summary>What should I say?</summary><p>For a complete note, say each heading before the facts: <strong>Subjective section, Objective section, Assessment section, Plan section.</strong></p><blockquote>{practiceScript}</blockquote><button className={styles.outlineButton} disabled={!consent||active} onClick={()=>{changeTranscript(practiceScript);setTarget("All sections");setMessage("Fictional example loaded. You can replace it with your own practice dictation.");}}>Load fictional example</button></details>
   <label className={styles.scribeLabel} htmlFor="practice-target">Organize into</label><select id="practice-target" className={styles.dictationSelect} value={target} disabled={active} onChange={e=>{setTarget(e.target.value as VoiceTarget);setNote(null);setReviewed(false);setUnassigned("");}}>{["All sections",...noteSections].map(k=><option key={k}>{k}</option>)}</select>
   <div className={styles.actions}><button className={styles.primary} disabled={!consent||active||!transcript.trim()} onClick={generate}>Generate SOAP note</button><button className={styles.outlineButton} disabled={!consent&&!transcript} onClick={clear}>Clear dictation</button></div>
   <p className={styles.muted}>Uses browser speech recognition, not a paid MAJClinic API. Dictation and text are not sent through MAJClinic&apos;s clinical API.</p>
  </section>
  <section className={styles.panel} aria-label="Fictional SOAP note">
   <div className={styles.panelHeader}><div><h2>SOAP note</h2><p>Editable, unsigned fictional draft</p></div><span className={styles.status+" "+styles[reviewed?"green":"slate"]}>{reviewed?"Practice reviewed":"Unsigned"}</span></div>
   {!note?<div className={styles.scribeEmpty}><span aria-hidden="true">≡</span><h3>No draft yet</h3><p>Record or enter fictional notes, then select Generate SOAP note.</p></div>:<>
    {unassigned&&<div className={styles.dictationWarning}><strong>Unassigned text — review required</strong><p>No section was inferred. Select the correct destination.</p><textarea className={styles.dictationText} aria-label="Unassigned transcript" rows={3} disabled={active} value={unassigned} onChange={e=>{setUnassigned(e.target.value);setReviewed(false);}}/><select className={styles.dictationSelect} aria-label="Unassigned destination" value={destination} onChange={e=>setDestination(e.target.value as VoiceTarget)}>{noteSections.map(k=><option key={k}>{k}</option>)}</select><button className={styles.outlineButton} disabled={!unassigned.trim()||active||destination==="All sections"||note[destination as keyof VoiceNote].length+unassigned.length+1>MAX_TRANSCRIPT} onClick={()=>{if(destination!=="All sections"){setNote(old=>old?{...old,[destination]:[old[destination],unassigned].filter(Boolean).join("\n")}:old);setUnassigned("");setReviewed(false);}}}>Add to section</button></div>}
    {noteSections.map(k=><label className={styles.dictationNoteField} key={k}>{k}<textarea className={styles.dictationText} rows={3} aria-label={k+" note"} maxLength={MAX_TRANSCRIPT} disabled={active} value={note[k]} placeholder="Not documented" onChange={e=>{setNote(old=>old?{...old,[k]:e.target.value}:old);setReviewed(false);}}/></label>)}
    <div className={styles.scribeMissing}><strong>{missing.length?"Missing documentation: "+missing.join(", "):"All four sections contain text"}</strong><p>Check every word against the fictional dictation. Missing facts remain missing; no new diagnosis or treatment is inferred.</p></div>
    <label className={styles.dictationCheck}><input type="checkbox" checked={reviewed} disabled={!!unassigned.trim()||!!missing.length||active} onChange={e=>setReviewed(e.target.checked)}/>I reviewed this fictional draft.</label>
    <button className={styles.outlineButton} disabled={active||!!unassigned.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(practiceNoteText(note));setMessage("Fictional SOAP note copied.");}catch{setMessage("Clipboard is unavailable. You can select the note text directly.");}}}>Copy fictional SOAP note</button>
   </>}
   <p className={styles.muted}>No claim, order, medical decision, signature or patient record is created.</p>
  </section>
 </div>;
}
