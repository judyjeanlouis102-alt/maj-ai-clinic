"use client";
import {useEffect,useRef,useState} from "react";
import {sampleVisits,type SampleVisitId,type VisitStatus} from "@/lib/workspace-sample";
import {virtualReadinessItems,virtualReady,type VirtualReadinessItem,type PracticeVisitPacket} from "@/lib/telehealth-practice";
import styles from "./ClinicWorkspace.module.css";
import PracticeDictation from "./PracticeDictation";
import Link from "next/link";

type Props={visits:Record<SampleVisitId,VisitStatus>;onCheckIn:(id:SampleVisitId)=>void;onComplete:(id:SampleVisitId)=>void;onSchedule:()=>void;packet:PracticeVisitPacket|null;onPacket:(packet:PracticeVisitPacket)=>void;onBilling:()=>void;onRefills:(id:SampleVisitId)=>void};
const virtualVisits=sampleVisits.filter(v=>v.method==="Virtual");
export default function PracticeTelehealth({visits,onCheckIn,onComplete,onSchedule,packet,onPacket,onBilling,onRefills}:Props){
 const [id,setId]=useState<SampleVisitId>(virtualVisits[0].id),[checks,setChecks]=useState<VirtualReadinessItem[]>([]),[inRoom,setInRoom]=useState(false);
 const [media,setMedia]=useState<"off"|"starting"|"on">("off"),[message,setMessage]=useState("");
 const stream=useRef<MediaStream|null>(null),video=useRef<HTMLVideoElement|null>(null),token=useRef(0),mounted=useRef(true);
 const visit=virtualVisits.find(v=>v.id===id)!,status=visits[id];
 function stopPreview(){token.current++;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;setMedia("off");}
 useEffect(()=>{
  mounted.current=true;
  const leave=()=>{token.current++;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;if(mounted.current){setMedia("off");}};
  const hidden=()=>{if(document.hidden)leave();};
  document.addEventListener("visibilitychange",hidden);window.addEventListener("pagehide",leave);
  return()=>{mounted.current=false;leave();document.removeEventListener("visibilitychange",hidden);window.removeEventListener("pagehide",leave);};
 },[]);
 async function testDevices(){
  if(media!=="off")return;
  if(!navigator.mediaDevices?.getUserMedia){setMessage("Local device testing requires a supported secure browser.");return;}
  setMedia("starting");setMessage("");const current=++token.current;
  try{
   const local=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
   if(!mounted.current||token.current!==current){local.getTracks().forEach(t=>t.stop());return;}
   stream.current=local;if(video.current)video.current.srcObject=local;
   setMedia("on");setMessage("Camera and microphone tracks are available. Preview stays on this device; nobody is connected.");
  }catch{if(mounted.current&&token.current===current){setMedia("off");setMessage("Camera or microphone unavailable. Check browser permissions or use the sample workflow without devices.");}}
 }
 function end(){stopPreview();setInRoom(false);onComplete(id);setMessage("Fictional visit marked complete. No actual patient session or appointment was created.");}
 return <>
 <div className={styles.heading}><div><p className={styles.kicker}>VIRTUAL CARE</p><h1>Telehealth</h1><p>Prepare virtual visits, test equipment and document the encounter.</p></div><span className={styles.status+" "+styles.amber}>Practice mode · no live calls</span></div>
 <div className={styles.telehealthLayout}>
  <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Virtual appointments</h2><p>Fictional schedule shared with the appointment workspace.</p></div><button className={styles.textButton} onClick={onSchedule}>All appointments →</button></div>
  {virtualVisits.map(v=><button key={v.id} className={styles.virtualVisit+(id===v.id?" "+styles.virtualSelected:"")} onClick={()=>{if(id!==v.id){stopPreview();setId(v.id);setInRoom(false);setChecks([]);setMessage("");}}}><span><strong>{v.time} · {v.service}</strong><small>{v.id} · Sample virtual visit</small></span><span className={styles.status+" "+styles[visits[v.id]==="Completed"?"green":"slate"]}>{visits[v.id]}</span></button>)}
  <div className={styles.typedOptions}><h3>Visit readiness</h3><p className={styles.muted}>These checks rehearse the workflow; they do not verify a real patient, consent or medical eligibility.</p>
  {virtualReadinessItems.map(item=><label className={styles.dictationCheck} key={item}><input type="checkbox" checked={checks.includes(item)} disabled={inRoom||status==="Completed"} onChange={e=>setChecks(old=>e.target.checked?[...old,item]:old.filter(x=>x!==item))}/>{item}</label>)}
  <div className={styles.actions}>{status==="Scheduled"&&<button className={styles.primary} onClick={()=>onCheckIn(id)}>Check in sample visit</button>}{status==="Checked in"&&!inRoom&&<button className={styles.primary} disabled={!virtualReady(status,checks)} onClick={()=>{setInRoom(true);setMessage("Practice consultation started. No patient or external video service is connected.");}}>Open practice consultation</button>}{status==="Completed"&&<button className={styles.primary} onClick={()=>document.getElementById("visit-scribe")?.scrollIntoView({behavior:"smooth"})}>Open Scribe to document</button>}</div></div>
  </section>
  <section className={styles.panel}><div className={styles.panelHeader}><div><h2>{inRoom?"Practice consultation":"Virtual visit room"}</h2><p>{visit.id} · {visit.service}</p></div><span className={styles.status+" "+styles[inRoom?"green":"slate"]}>{inRoom?"Practice session":"Not connected"}</span></div>
   <div className={styles.videoPreview}><video ref={video} muted autoPlay playsInline aria-label="Local camera preview" className={media==="on"?styles.visibleVideo:styles.hiddenVideo}/>{media!=="on"&&<div><span className={styles.videoIcon} aria-hidden="true">▣</span><strong>{media==="starting"?"Requesting devices…":"No video connection"}</strong><p>Local camera preview only</p></div>}</div>
   <p className={styles.muted}>Optional device check: use only your own camera and microphone in a private setting, with no patients present. Nothing is recorded, uploaded or sent to another device.</p>
   <div className={styles.actions}>{media==="off"?<button className={styles.outlineButton} onClick={()=>void testDevices()}>Test my camera &amp; microphone</button>:<button className={styles.outlineButton} onClick={stopPreview}>Stop device test</button>}{inRoom&&<button className={styles.primary} onClick={end}>End practice consultation</button>}</div>
   {message&&<div className={styles.feedback} role="status">{message}</div>}
   {inRoom&&<p className={styles.muted}>This is a local rehearsal, not a video call. Use the linked Scribe below while the visit is open. End the consultation to update the sample schedule.</p>}
   {(!inRoom&&(status!=="Completed"||packet?.visitId===id))&&<button className={styles.outlineButton} onClick={()=>onRefills(id)}>Medication refills for {id} →</button>}
   {packet?.visitId===id&&<div className={styles.feedback}><strong>Billing review packet prepared for {id}.</strong> <button className={styles.textButton} onClick={onBilling}>Open linked claims workspace →</button></div>}
   <div className={styles.dictationWarning}><strong>Live telehealth is not connected.</strong><p>Real sessions require authenticated patient and clinician access, appointment-specific invitations, approved video/hosting services and verified clinic privacy policies. No Zoom meeting, message or external link is created. <Link href="/clinical-scribe"><strong>Open clinical staff access →</strong></Link></p></div>
  </section>
 </div>
 {(inRoom||status==="Completed")&&<div id="visit-scribe"><div className={styles.heading}><div><p className={styles.kicker}>LINKED ENCOUNTER</p><h1>Visit documentation</h1><p>{id} · Type or dictate the note without leaving the consultation workflow.</p></div></div><PracticeDictation key={id} encounterId={id} initialPacket={packet?.visitId===id?packet:undefined} allowHandoff={status==="Completed"} onHandoff={(note,templateId)=>onPacket({visitId:id,note,templateId,status:"review_required"})}/></div>}
 </>;
}

