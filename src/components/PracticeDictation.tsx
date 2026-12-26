"use client";
import {useEffect,useRef,useState} from "react";
import {appendDictationSegment,appendedPracticeSource,mergePracticeDraft,segmentDivider,emptyVoiceNote,documentationProgress,formattedPracticeExport,getPracticeTemplate,MAX_TRANSCRIPT,noteSections,organizePracticeNarrative,practiceScript,practiceTemplates,readSpeechResults,speechErrorMessage,type SpeechResultEventLike,type VoiceNote,type VoiceSection,type VoiceTarget,type PracticeTemplateId} from "@/lib/practice-dictation";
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
const maxRecording=90;

function downloadText(text:string){
 const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download="MAJClinic_Fictional_SOAP_Note.txt";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function downloadPDF(text:string){
 const {jsPDF}=await import("jspdf");
 const pdf=new jsPDF({unit:"mm",format:"a4"});const width=pdf.internal.pageSize.getWidth(),height=pdf.internal.pageSize.getHeight();let page=0,y=0;
 const begin=()=>{if(page++)pdf.addPage();pdf.setFillColor(20,48,73);pdf.rect(0,0,width,24,"F");pdf.setTextColor(255,255,255);pdf.setFont("helvetica","bold");pdf.setFontSize(19);pdf.text("MAJClinic",16,11);pdf.setFontSize(9);pdf.text("FICTIONAL PRACTICE | UNSIGNED DRAFT",16,18);pdf.setTextColor(25,48,66);pdf.setFont("helvetica","normal");pdf.setFontSize(11);y=33;};
 begin();
 for(const raw of text.split("\n")){
   const lines=raw?pdf.splitTextToSize(raw,width-32) as string[]:[""];
   for(const line of lines){if(y>height-20)begin();if(line){pdf.text(line,16,y);y+=5.5;}else y+=3;}
 }
 const count=pdf.getNumberOfPages();for(let p=1;p<=count;p++){pdf.setPage(p);pdf.setFontSize(8);pdf.setTextColor(90,105,120);pdf.text("Fictional training only. Not a medical record.",16,height-9);pdf.text(String(p)+" / "+count,width-16,height-9,{align:"right"});}
 pdf.save("MAJClinic_Fictional_SOAP_Note.pdf");
}

export default function PracticeDictation({encounterId,allowHandoff=false,onHandoff,initialPacket}:{encounterId?:string;allowHandoff?:boolean;onHandoff?:(note:VoiceNote,templateId:PracticeTemplateId)=>void;initialPacket?:{note:VoiceNote;templateId:PracticeTemplateId}}={}){
 const [supported,setSupported]=useState<boolean|null>(null),[local,setLocal]=useState<LocalStatus>("checking");
 const [entry,setEntry]=useState<"voice"|"typed">("voice");
 const [mode,setMode]=useState<"browser"|"local">("browser"),[consent,setConsent]=useState(!!initialPacket),[browserConsent,setBrowserConsent]=useState(false);
 const [stage,setStage]=useState<Stage>("idle"),[elapsed,setElapsed]=useState(0),[message,setMessage]=useState(""),[transcript,setTranscript]=useState(""),[interim,setInterim]=useState("");
 const [target,setTarget]=useState<VoiceTarget>("All sections"),[templateId,setTemplateId]=useState<PracticeTemplateId>(initialPacket?.templateId??(encounterId?"telehealth":"follow-up"));
 const [autoDraft,setAutoDraft]=useState(true),[smart,setSmart]=useState(true),[note,setNote]=useState<VoiceNote|null>(initialPacket?{...initialPacket.note}:null),[unassigned,setUnassigned]=useState(""),[suggestions,setSuggestions]=useState<{section:VoiceSection;text:string}[]>([]);
 const [destination,setDestination]=useState<VoiceSection>("Subjective"),[reviewed,setReviewed]=useState(!!initialPacket),[generatedSource,setGeneratedSource]=useState(""),[edited,setEdited]=useState(!!initialPacket),[exporting,setExporting]=useState(false),[confirmRebuild,setConfirmRebuild]=useState(false);
 const instance=useRef<SpeechEngine|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),mounted=useRef(true),generation=useRef(0),recordingStage=useRef<Stage>("idle");
 const currentTranscript=useRef(""),editedRef=useRef(!!initialPacket);
 const active=stage!=="idle",template=getPracticeTemplate(templateId);
 const destroy=()=>{generation.current++;if(timer.current)clearTimeout(timer.current);timer.current=null;const engine=instance.current;instance.current=null;if(engine){engine.onstart=null;engine.onresult=null;engine.onerror=null;engine.onend=null;try{engine.abort();}catch{}}recordingStage.current="idle";};
 useEffect(()=>{
  mounted.current=true;let cancelled=false;
  const ctor=getEngine();setSupported(!!ctor);
  if(ctor?.available){ctor.available({langs:[locale],processLocally:true}).then(result=>{if(!cancelled){setLocal(result);if(result==="available")setMode("local");}}).catch(()=>{if(!cancelled)setLocal("unavailable");});}else setLocal("unavailable");
  const leave=()=>{const wasActive=recordingStage.current!=="idle";destroy();if(mounted.current&&wasActive){setStage("idle");setInterim("");setMessage("Microphone stopped when the page was hidden. Final words are retained.");}};
  const visibility=()=>{if(document.hidden)leave();};
  window.addEventListener("pagehide",leave);document.addEventListener("visibilitychange",visibility);
  return()=>{cancelled=true;mounted.current=false;destroy();window.removeEventListener("pagehide",leave);document.removeEventListener("visibilitychange",visibility);};
 },[]);
 useEffect(()=>{if(stage!=="listening")return;const started=Date.now();const id=setInterval(()=>setElapsed(Math.min(maxRecording,Math.floor((Date.now()-started)/1000))),250);return()=>clearInterval(id);},[stage]);
 function changeTranscript(value:string){
  const next=value.slice(0,MAX_TRANSCRIPT);if(next===currentTranscript.current)return;
  currentTranscript.current=next;setTranscript(next);setReviewed(false);setConfirmRebuild(false);
 }
 function markEdited(){editedRef.current=true;setEdited(true);setReviewed(false);setConfirmRebuild(false);}
 function clear(){destroy();setStage("idle");setElapsed(0);setInterim("");changeTranscript("");setNote(null);setUnassigned("");setSuggestions([]);setGeneratedSource("");editedRef.current=false;setEdited(false);setReviewed(false);setConfirmRebuild(false);setMessage("");}
 function changeConsent(value:boolean){setConsent(value);if(!value){setBrowserConsent(false);clear();}}
 function appendToDraft(text:string){
   if(!note)return false;
   const addition=appendedPracticeSource(generatedSource,text);
   if(!addition)return false;
   try{
     const merged=mergePracticeDraft(note,unassigned,addition,smart);
     setNote(merged.note);setUnassigned(merged.unassigned);setSuggestions(old=>[...old,...merged.suggestions]);
     setGeneratedSource(text);setReviewed(false);setConfirmRebuild(false);
     setMessage("New dictation added. Existing edits were preserved. Review the updated draft.");
     return true;
   }catch{return false;}
 }
 function generateFrom(text:string,automatic=false){
   if(!text.trim())return;
   if(automatic&&editedRef.current){if(!appendToDraft(text))setMessage("New dictation retained. Your edited SOAP draft was preserved; rebuild only if you want to replace those edits.");return;}
   try{
    const formatted=organizePracticeNarrative(text,smart);
    setNote(formatted.note);setUnassigned(formatted.unassigned);setSuggestions(formatted.suggestions);setGeneratedSource(text);setReviewed(false);setConfirmRebuild(false);editedRef.current=false;setEdited(false);
    setMessage(formatted.unassigned?"Draft generated. Review suggested placements and assign unclear text.":"Unsigned fictional SOAP draft generated. Review all sections.");
   }catch(e){setMessage(e instanceof Error?e.message:"Please review your fictional transcript.");}
 }
 function blankNote(){
   if(!consent||active)return;
   if(note||transcript.trim()){setMessage("A draft or transcript already exists. Clear it first to start a blank note.");return;}
   setNote(emptyVoiceNote());setGeneratedSource(transcript);setUnassigned("");setSuggestions([]);setReviewed(false);markEdited();setMessage("Blank SOAP draft opened. Type directly into the four note sections.");
 }
 function generate(){if(!consent||active||!transcript.trim())return;if(editedRef.current&&!confirmRebuild){setConfirmRebuild(true);setMessage("Rebuilding from the transcript replaces your manual edits. Choose Rebuild and replace only if intended.");return;}generateFrom(transcript);}
 async function prepareLocal(){
  const ctor=getEngine();if(!ctor?.install)return;setLocal("downloading");setMessage("Preparing the browser's on-device English speech pack…");
  try{const installed=await ctor.install({langs:[locale],processLocally:true});if(!mounted.current)return;setLocal(installed?"available":"unavailable");if(installed){setMode("local");setMessage("On-device speech is ready.");}else setMessage("On-device speech could not be prepared. Use browser voice after the fictional-only notices or type your text.");}
  catch{if(mounted.current){setLocal("unavailable");setMessage("The on-device language pack is unavailable.");}}
 }
 function start(){
  if(!consent||recordingStage.current!=="idle"||(mode==="browser"&&!browserConsent)||(mode==="local"&&local!=="available"))return;
  if(currentTranscript.current.length>=MAX_TRANSCRIPT){setMessage("Transcript limit reached. Clear or shorten it before recording again.");return;}
  const ctor=getEngine();if(!ctor){setMessage("This browser does not expose speech recognition. Use the microphone on your phone keyboard or type your fictional transcript.");return;}
  destroy();const token=generation.current;const existing=currentTranscript.current;const captureTarget=target;let engine:SpeechEngine;
  try{engine=new ctor();if(mode==="local"){if(!("processLocally" in engine))throw Error("Local processing is unavailable.");engine.processLocally=true;}
   engine.lang=locale;engine.maxAlternatives=1;engine.continuous=true;engine.interimResults=true;instance.current=engine;
  }catch{setMessage("Cannot initialize the selected speech mode. Choose an available mode.");return;}
  const current=()=>mounted.current&&generation.current===token&&instance.current===engine;
  let finalText="",reportedError=false;
  const finish=()=>{if(!current())return;destroy();setStage("idle");setInterim("");if(!reportedError){if(finalText&&autoDraft)generateFrom(currentTranscript.current,true);else setMessage(finalText?"Recording ended. Review the transcript, then generate the SOAP note.":"No final words detected. Start again or type a fictional transcript.");}};
  const requestStop=()=>{if(!current())return;recordingStage.current="stopping";setStage("stopping");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(finish,5000);try{engine.stop();}catch{finish();}};
  engine.onstart=()=>{if(!current())return;recordingStage.current="listening";setStage("listening");setElapsed(0);setMessage("Listening — "+(captureTarget==="All sections"?"full encounter":captureTarget)+".");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(requestStop,maxRecording*1000);};
  engine.onresult=(event)=>{if(!current())return;const result=readSpeechResults(event);if(result.final){finalText=result.final;const next=appendDictationSegment(existing,finalText,captureTarget);changeTranscript(next.text);if(next.limited||next.text.length>=MAX_TRANSCRIPT){reportedError=true;setMessage("Transcript limit reached. Final words retained up to the limit.");requestStop();}}setInterim(result.interim.slice(0,MAX_TRANSCRIPT));};
  engine.onerror=(event)=>{if(!current())return;reportedError=true;setMessage(speechErrorMessage(event.error));setInterim("");finish();};
  engine.onend=finish;
  recordingStage.current="starting";setStage("starting");setElapsed(0);setInterim("");setMessage("Requesting microphone access…");
  try{timer.current=setTimeout(()=>{if(current()){reportedError=true;setMessage("Microphone did not start. Check browser permissions and try again.");finish();}},15000);engine.start();}
  catch{destroy();setStage("idle");setMessage("Could not start microphone. Check browser permissions or use typed fictional text.");}
 }
 function stop(){const engine=instance.current;if(!engine)return;recordingStage.current="stopping";setStage("stopping");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{destroy();if(mounted.current){setStage("idle");setInterim("");setMessage("Microphone stopped. Final words retained; generate the draft when ready.");}},5000);try{engine.stop();}catch{destroy();setStage("idle");setInterim("");}}
 function insertHeading(){if(target==="All sections")return;const old=currentTranscript.current;const value=[old.trim(),target+" section. "].filter(Boolean).join(segmentDivider);if(value.length<=MAX_TRANSCRIPT)changeTranscript(value);}
 const progress=note?documentationProgress(note,unassigned):null,stale=!!note&&generatedSource!==transcript;
 const micAllowed=supported===true&&consent&&(mode==="local"?local==="available":browserConsent);
 const exportText=()=>note?formattedPracticeExport(note,templateId,unassigned,reviewed&&!stale):"";
 const exportReady=!!note&&consent&&!active&&!stale&&!!(progress?.filled||unassigned.trim());
 return <>
 <div className={styles.scribeTemplateBar}>
  <div><label className={styles.scribeLabel} htmlFor="practice-template">Encounter template</label><select id="practice-template" className={styles.dictationSelect} value={templateId} disabled={active} onChange={e=>{setTemplateId(e.target.value as PracticeTemplateId);setReviewed(false);}}>{practiceTemplates.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
  <div className={styles.scribeTemplateMeta}><strong>{template.specialty}</strong><span>{encounterId?encounterId+" · virtual encounter":"Four-section SOAP documentation"}</span></div>
  <div className={styles.scribeTemplateMeta}><strong>{progress?progress.filled+" / 4 sections":"0 / 4 sections"}</strong><span>{stale?"Transcript changed":reviewed?"Practice reviewed":"Unsigned draft"}</span></div>
 </div>
 <div className={styles.scribeGrid}>
  <section className={styles.panel} aria-label="Practice voice dictation">
   <div className={styles.panelHeader}><div><h2>{entry==="voice"?"Voice dictation":"Type encounter notes"}</h2><p>Write notes yourself or record speech, then review an editable SOAP draft.</p></div><span className={styles.status+" "+styles.amber}>Fictional practice</span></div>
   <div className={styles.dictationWarning}><strong>Do not use real patient information.</strong><p>Only dictate fictional practice encounters. No recording or note is saved to MAJClinic. Browser voice may send audio to its speech provider; it is not approved for patient records.</p></div>
   <label className={styles.dictationCheck}><input type="checkbox" checked={consent} onChange={e=>changeConsent(e.target.checked)}/><span>I will use only fictional information, with no patient identifiers.</span></label>
   <div className={styles.captureTargets} role="group" aria-label="Note input method"><button className={entry==="typed"?styles.captureSelected:""} aria-pressed={entry==="typed"} disabled={active} onClick={()=>{setEntry("typed");setMessage("");}}>Type notes</button><button className={entry==="voice"?styles.captureSelected:""} aria-pressed={entry==="voice"} disabled={active} onClick={()=>{setEntry("voice");setMessage("");}}>Record voice</button></div>
   {entry==="typed"&&<div className={styles.typedOptions}><h3>Start with a blank SOAP note</h3><p className={styles.muted}>Write directly in Subjective, Objective, Assessment and Plan, or type a complete fictional encounter below and generate a draft.</p><button className={styles.primary} disabled={!consent||active||!!note||!!transcript.trim()} onClick={blankNote}>Start blank SOAP note</button></div>}
   {entry==="voice"&&<><label className={styles.scribeLabel} htmlFor="dictation-mode">Speech recognition</label>
   <select id="dictation-mode" className={styles.dictationSelect} value={mode} disabled={active} onChange={e=>{setMode(e.target.value as "browser"|"local");setMessage("");}}>
    <option value="browser">Browser voice (online service may be used)</option><option value="local" disabled={local==="unavailable"||local==="checking"}>On-device voice {local==="available"?"(ready)":local==="unavailable"?"(unavailable)":""}</option>
   </select>
   {mode==="browser"?<label className={styles.dictationCheck}><input type="checkbox" checked={browserConsent} disabled={!consent||active} onChange={e=>setBrowserConsent(e.target.checked)}/><span>I understand the browser may process my fictional audio through its own speech service.</span></label>:local!=="available"?<button className={styles.outlineButton} disabled={!consent||local==="downloading"} onClick={()=>void prepareLocal()}>{local==="downloading"?"Preparing on-device speech…":"Prepare on-device English speech"}</button>:<p className={styles.muted}>On-device English recognition is available. Voice stays on this device in this mode.</p>}
   <span className={styles.scribeLabel}>Dictate into</span>
   <div className={styles.captureTargets} role="group" aria-label="Dictation destination">{(["All sections",...noteSections] as VoiceTarget[]).map(k=><button key={k} disabled={active} aria-pressed={target===k} className={target===k?styles.captureSelected:""} onClick={()=>setTarget(k)}>{k==="All sections"?"Entire encounter":k}</button>)}</div>
   <p className={styles.muted}>{target==="All sections"?"Speak normally, or say each SOAP heading before its facts. Ambiguous details stay unassigned.":template.prompts[target]+" New recordings append to this section."}</p>
   <div className={styles.micPanel}>
    <button className={styles.micButton+" "+(active?styles.micActive:"")} disabled={!active&&!micAllowed||stage==="stopping"} onClick={()=>active?stop():start()} aria-label={active?"Stop recording":"Start recording"}>
     <span className={styles.micGlyph} aria-hidden="true">{active?"■":"🎙"}</span><span>{stage==="listening"?"Stop recording":stage==="starting"?"Cancel microphone":stage==="stopping"?"Stopping…":"Start recording"}</span>
    </button>
    <div className={styles.micStatus}><strong>{stage==="listening"?"Listening now":stage==="starting"?"Waiting for microphone":stage==="stopping"?"Finishing dictation":"Microphone off"}</strong><p>{active?"Recording · "+String(Math.floor(elapsed/60)).padStart(2,"0")+":"+String(elapsed%60).padStart(2,"0")+" / 01:30":micAllowed?"Ready to dictate.":("Acknowledge the notices to enable recording.")}</p>{stage==="listening"&&<div className={styles.micMeter} aria-hidden="true">{[1,2,3,4,5,6,7,8].map(i=><span key={i} style={{animationDelay:i*0.11+"s"}}/>)}</div>}</div>
   </div>
   {supported===false&&<p className={styles.dictationWarning}>Voice recognition is not supported in this browser. Use Chrome or your device keyboard microphone in the transcript field.</p>}</>}
   <div className={styles.dictationSettings}>{entry==="voice"&&<label className={styles.dictationCheck}><input type="checkbox" checked={autoDraft} disabled={active} onChange={e=>setAutoDraft(e.target.checked)}/>Generate draft automatically when recording ends</label>}<label className={styles.dictationCheck}><input type="checkbox" checked={smart} disabled={active} onChange={e=>{setSmart(e.target.checked);setReviewed(false);}}/>Suggest SOAP placement for clearly worded narrative</label></div>
   {message&&<div className={styles.feedback} role="status">{message}</div>}
   <div className={styles.transcriptHeading}><label className={styles.scribeLabel} htmlFor="practice-transcript">{entry==="typed"?"Typed fictional encounter":"Fictional transcript"}</label>{target!=="All sections"&&<button className={styles.textButton} disabled={!consent||active} onClick={insertHeading}>Insert {target} heading</button>}</div>
   <textarea className={styles.dictationText} id="practice-transcript" placeholder={entry==="typed"?"Type a fictional encounter here, then generate SOAP.":"Your dictated text appears here. You can also type a fictional encounter."} value={transcript} disabled={!consent||active} maxLength={MAX_TRANSCRIPT} onChange={e=>changeTranscript(e.target.value)} rows={8}/>
   {interim&&<p className={styles.interim} aria-live="polite">Hearing: {interim}</p>}
   <div className={styles.dictationCount}>{transcript.length.toLocaleString()} / {MAX_TRANSCRIPT.toLocaleString()} characters</div>
   <details className={styles.dictationHelp}><summary>Fictional examples and speech tips</summary><p>Say each heading before its facts, or select one section and record directly. Review recognized words before exporting.</p><blockquote>{practiceScript}</blockquote><div className={styles.actions}><button className={styles.outlineButton} disabled={!consent||active} onClick={()=>{changeTranscript(practiceScript);setTarget("All sections");setMessage("Fictional example loaded.");}}>Load structured example</button><button className={styles.outlineButton} disabled={!consent||active} onClick={()=>{changeTranscript("Fictional patient reports occasional headache. Patient denies nausea. Recorded temperature is 98.6 degrees Fahrenheit. Clinician assesses headache. Clinician plans follow-up next week.");setTarget("All sections");setMessage("Fictional narrative loaded. Generate the draft and review suggested placements.");}}>Load narrative example</button></div></details>
   <div className={styles.actions}><button className={styles.primary} disabled={!consent||active||!transcript.trim()} onClick={generate}>{confirmRebuild?"Rebuild and replace edits":stale?"Rebuild SOAP note":"Generate SOAP note"}</button>{confirmRebuild&&<button className={styles.outlineButton} onClick={()=>setConfirmRebuild(false)}>Keep my edits</button>}<button className={styles.outlineButton} disabled={!consent&&!transcript} onClick={clear}>Clear dictation</button></div>
   <p className={styles.muted}>No paid API. The draft stays in this workspace&apos;s memory; export it before leaving Scribe. Browser voice may use the browser speech provider.</p>
  </section>
  <section className={styles.panel} aria-label="Fictional SOAP note">
   <div className={styles.panelHeader}><div><h2>SOAP note</h2><p>{template.label} · Editable unsigned draft</p></div><span className={styles.status+" "+styles[reviewed?"green":"slate"]}>{reviewed?"Practice reviewed":"Unsigned"}</span></div>
   {!note?<div className={styles.scribeEmpty}><span aria-hidden="true">≡</span><h3>No draft yet</h3><p>Choose Type notes to start a blank SOAP note, or record and generate a draft.</p></div>:<>
    {stale&&<div className={styles.dictationWarning}><strong>Transcript changed.</strong><p>Your existing {edited?"edited ":""}draft is preserved. {appendedPracticeSource(generatedSource,transcript)?"Append new dictation without replacing your edits, or rebuild from the entire transcript.":"Rebuild to include the changed source before review or export."}</p>{appendedPracticeSource(generatedSource,transcript)&&<button className={styles.outlineButton} disabled={active} onClick={()=>appendToDraft(transcript)}>Append new dictation, keep edits</button>}</div>}
    <div className={styles.scribeProgress}><div><strong>{progress!.filled} of 4 sections documented</strong><span>{progress!.words} words</span></div><div className={styles.progress} role="progressbar" aria-label="SOAP sections documented" aria-valuemin={0} aria-valuemax={4} aria-valuenow={progress!.filled}><div style={{width:progress!.filled/4*100+"%"}}/></div><div className={styles.scribeProgressSections}>{noteSections.map(k=><span key={k} className={styles.status+" "+styles[note[k].trim()?"green":"amber"]}>{note[k].trim()?"✓ ":"– "}{k}</span>)}</div></div>
    {suggestions.length>0&&<details className={styles.dictationHelp}><summary>{suggestions.length} suggested narrative placement{suggestions.length===1?"":"s"} — review</summary><p>These are verbatim source statements, not diagnoses or new facts. Verify their placement and edit the note.</p>{suggestions.map((s,i)=><div className={styles.suggestionRow} key={i}><strong>{s.section}</strong><span>{s.text}</span></div>)}</details>}
    {unassigned&&<div className={styles.dictationWarning}><strong>Unassigned text — review required</strong><p>Select a destination; ambiguous information is not silently classified.</p><textarea className={styles.dictationText} aria-label="Unassigned transcript" rows={3} disabled={active} value={unassigned} onChange={e=>{setUnassigned(e.target.value);markEdited();}}/><select className={styles.dictationSelect} aria-label="Unassigned destination" value={destination} onChange={e=>setDestination(e.target.value as VoiceSection)}>{noteSections.map(k=><option key={k}>{k}</option>)}</select><button className={styles.outlineButton} disabled={!unassigned.trim()||active||note[destination].length+unassigned.length+1>MAX_TRANSCRIPT} onClick={()=>{setNote(old=>old?{...old,[destination]:[old[destination],unassigned].filter(Boolean).join("\n")}:old);setUnassigned("");markEdited();}}>Add to section</button></div>}
    {noteSections.map(k=><label className={styles.dictationNoteField} key={k}>{k}<span className={styles.notePrompt}>{template.prompts[k]}</span><textarea className={styles.dictationText} rows={4} aria-label={k+" note"} maxLength={MAX_TRANSCRIPT} disabled={active} value={note[k]} placeholder="Not documented" onChange={e=>{setNote(old=>old?{...old,[k]:e.target.value}:old);markEdited();}}/></label>)}
    <div className={styles.scribeMissing}><strong>{progress!.missing.length?"Missing documentation: "+progress!.missing.join(", "):"All four sections contain text"}</strong><p>Check every word, negation, medication name and number against the fictional source. Completeness is not clinical accuracy or medical necessity.</p></div>
    <label className={styles.dictationCheck}><input type="checkbox" checked={reviewed} disabled={stale||!!unassigned.trim()||!!progress!.missing.length||active} onChange={e=>setReviewed(e.target.checked)}/>I reviewed all headings and source facts in this fictional draft.</label>
    <div className={styles.exportActions}><button className={styles.primary} disabled={!exportReady} onClick={async()=>{try{await navigator.clipboard.writeText(exportText());setMessage("Fictional SOAP note copied.");}catch{setMessage("Clipboard is unavailable. Download the fictional note instead.");}}}>Copy note</button><button className={styles.outlineButton} disabled={!exportReady} onClick={()=>{downloadText(exportText());setMessage("Fictional text export requested.");}}>Download TXT</button><button className={styles.outlineButton} disabled={!exportReady||exporting} onClick={async()=>{setExporting(true);try{await downloadPDF(exportText());setMessage("Fictional PDF export requested.");}catch{setMessage("PDF export unavailable. Use the TXT option.");}finally{setExporting(false);}}}>{exporting?"Preparing PDF…":"Download PDF"}</button></div>
    {onHandoff&&<div className={styles.typedOptions}><h3>Linked billing review</h3><p className={styles.muted}>{allowHandoff?"Create a review packet for this completed fictional visit. No codes or claims are generated.":"Complete the virtual visit before creating the billing-review packet."}</p><button className={styles.primary} disabled={!allowHandoff||!reviewed||!exportReady||!!unassigned.trim()||!!progress!.missing.length} onClick={()=>{onHandoff({...note},templateId);setMessage("Fictional billing-review packet created for the same encounter.");}}>Create linked billing review packet</button></div>}
    <p className={styles.muted}>Exports are labeled fictional and unsigned. They may contain incomplete sections or unassigned text.</p>
   </>}
   <p className={styles.muted}>No claim, order, medical decision, signature or patient record is created.</p>
  </section>
 </div></>;
}
