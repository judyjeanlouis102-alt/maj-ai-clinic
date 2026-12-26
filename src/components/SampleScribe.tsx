"use client";
import Link from "next/link";
import PracticeDictation from "./PracticeDictation";
import {useState} from "react";
import {buildSampleScribeNote, scribeEncounters} from "@/lib/sample-scribe";
import styles from "./ClinicWorkspace.module.css";

export default function SampleScribe(){
 const [mode,setMode]=useState<"voice"|"scenario">("voice");
 const [id,setId]=useState(scribeEncounters[0].id);
 const encounter=scribeEncounters.find(item=>item.id===id)!;
 const [selected,setSelected]=useState<string[]>(encounter.statements.map(item=>item.id));
 const [draft,setDraft]=useState<ReturnType<typeof buildSampleScribeNote>|null>(null);
 const [reviewed,setReviewed]=useState(false);
 const [message,setMessage]=useState("");
 const clearDraft=()=>{setDraft(null);setReviewed(false);setMessage("");};
 const choose=(value:string)=>{const next=scribeEncounters.find(item=>item.id===value)!;setId(value);setSelected(next.statements.map(item=>item.id));clearDraft();};
 return <>
  <div className={styles.heading}><div><p className={styles.kicker}>CLINICAL DOCUMENTATION</p><h1>Clinical Scribe</h1><p>Type a note directly or dictate an encounter, then review the structured SOAP draft.</p></div><span className={styles.status+" "+styles.amber}>Sample records only</span></div>
  <div className={styles.feedback}>For real patient documentation and voice dictation, <Link href="/clinical-scribe"><strong>open Clinical staff access →</strong></Link>. Clinical entry remains locked pending approved hosting and services.</div>
  <div className={styles.scribeMode} role="group" aria-label="Scribe mode"><button className={mode==="voice"?styles.modeSelected:""} aria-pressed={mode==="voice"} onClick={()=>setMode("voice")}>Write or dictate</button><button className={mode==="scenario"?styles.modeSelected:""} aria-pressed={mode==="scenario"} onClick={()=>setMode("scenario")}>Sample encounters</button></div>
  {mode==="voice"?<PracticeDictation/>:<div className={styles.scribeGrid}>
   <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Encounter details</h2><p>Choose a fictional visit and its documented statements.</p></div><span className={styles.status+" "+styles.slate}>{encounter.id}</span></div>
    <label className={styles.scribeLabel} htmlFor="sample-scribe-visit">Sample encounter</label><select id="sample-scribe-visit" className={styles.scribeSelect} value={id} onChange={e=>choose(e.target.value)}>{scribeEncounters.map(item=><option key={item.id} value={item.id}>{item.specialty} — {item.title}</option>)}</select>
    <h3>Source statements</h3><p className={styles.muted}>Select only the statements to include. Unrecorded sections are marked as missing.</p>
    <div className={styles.scribeStatements}>{encounter.statements.map(item=><label key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={e=>{setSelected(old=>e.target.checked?[...old,item.id]:old.filter(value=>value!==item.id));clearDraft();}}/><span><strong>{item.section}</strong>{item.text}</span></label>)}</div>
    <button className={styles.primary} disabled={!selected.length} onClick={()=>{setDraft(buildSampleScribeNote(id,selected));setReviewed(false);setMessage("Unsigned sample draft generated.");}}>Generate SOAP note</button>
    <p className={styles.muted}>Live dictation and clinical note processing require an approved speech and documentation service. Do not enter patient information.</p>
   </section>
   <section className={styles.panel}><div className={styles.panelHeader}><div><h2>SOAP note</h2><p>Draft for clinician review</p></div><span className={styles.status+" "+styles[reviewed?"green":"slate"]}>{reviewed?"Sample reviewed":"Unsigned"}</span></div>
    {message&&<div className={styles.feedback} role="status">{message}</div>}
    {draft?<><div className={styles.scribeNote}>{draft.sections.map(section=><article key={section.section}><h3>{section.section}</h3><p>{section.text}</p></article>)}</div>
      <div className={styles.scribeMissing}><strong>{draft.missing.length?"Missing documentation":"All four sample sections present"}</strong>{draft.missing.length?<ul>{draft.missing.map(section=><li key={section}>{section} — not documented</li>)}</ul>:<p>Verify the actual source and clinical accuracy before signing any real record.</p>}</div>
      <div className={styles.actions}><button className={styles.primary} disabled={!draft.complete||reviewed} onClick={()=>{setReviewed(true);setMessage("Sample review acknowledged. No note was signed or saved to a medical record.");}}>Acknowledge sample review</button><button className={styles.outlineButton} onClick={async()=>{try{await navigator.clipboard.writeText(draft.text);setMessage("Sample draft copied.");}catch{setMessage("Clipboard unavailable. Select the note text to copy it.");}}}>Copy sample note</button></div>
     </>:<div className={styles.scribeEmpty}><span aria-hidden="true">≡</span><h3>No draft yet</h3><p>Generate a note from the selected source statements.</p></div>}
    <p className={styles.muted}>No clinical diagnosis, order, signature, billing code or claim is generated from this workspace.</p>
   </section>
  </div>}
 </>;
}
