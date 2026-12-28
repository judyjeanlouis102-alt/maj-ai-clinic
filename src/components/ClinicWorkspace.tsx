"use client";
import Link from "next/link";
import { useState } from "react";
import {
  sampleClaims, sampleVisits, documentationItems, reviewSampleClaim, reviewStatus,
  acknowledgeSampleClaim, nextSampleVisitStatus, samplePayment,
  type SampleClaimId, type ClaimStatus, type SampleVisitId, type VisitStatus, type DocumentItem,
} from "@/lib/workspace-sample";
import styles from "./ClinicWorkspace.module.css";
import SampleScribe from "./SampleScribe";
import PracticeRefills from "./PracticeRefills";
import {initialRefills,isOpenRefill} from "@/lib/refill-workflow";
import PracticeTelehealth from "./PracticeTelehealth";
import type {PracticeVisitPacket} from "@/lib/telehealth-practice";
import {InsurancePractice,AuthorizationPractice,LabsPractice} from "./PracticeAncillary";

type View = "overview"|"scribe"|"claims"|"schedule"|"telehealth"|"authorization"|"insurance"|"labs"|"documentation"|"payments"|"recovery"|"refills";
const tabs: {id:View;label:string;icon:string}[] = [
  {id:"overview",label:"Overview",icon:"◈"},
  {id:"scribe",label:"Scribe",icon:"✎"},
  {id:"schedule",label:"Schedule",icon:"▦"},
  {id:"telehealth",label:"Telehealth",icon:"▣"},
  {id:"documentation",label:"Documentation",icon:"≡"},
  {id:"refills",label:"Medication Refills",icon:"✚"},
  {id:"labs",label:"Labs",icon:"⊞"},
  {id:"claims",label:"Claims",icon:"▤"},
  {id:"authorization",label:"Prior authorization",icon:"✓"},
  {id:"insurance",label:"Insurance network",icon:"◎"},
  {id:"recovery",label:"Denial recovery",icon:"↺"},
  {id:"payments",label:"Billing & payments",icon:"↗"},
];
const initialClaims = () => Object.fromEntries(sampleClaims.map(c=>[c.id,"Unreviewed"])) as Record<SampleClaimId,ClaimStatus>;
const initialVisits = () => Object.fromEntries(sampleVisits.map(v=>[v.id,"Scheduled"])) as Record<SampleVisitId,VisitStatus>;
const money=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
const claimTone=(status:ClaimStatus)=>status==="Reviewed"||status==="Checks passed"?"green":status==="Needs resolution"?"amber":"slate";
function Status({status,tone="slate"}:{status:string;tone?:string}){return <span className={styles.status+" "+styles[tone]}>{status}</span>;}

export default function ClinicWorkspace({initialView}:{initialView?:string}) {
  const [view,setView]=useState<View>(tabs.find(t=>t.id===initialView)?.id??"overview");
  const [claims,setClaims]=useState(initialClaims);
  const [visits,setVisits]=useState(initialVisits);
  const [docs,setDocs]=useState<DocumentItem[]>([]);
  const [selected,setSelected]=useState<SampleClaimId>("CLM-001");
  const [filter,setFilter]=useState("all");
  const [showAppeal,setShowAppeal]=useState(false);
  const [reconciled,setReconciled]=useState(false);
  const [notice,setNotice]=useState("");
  const [scribeReset,setScribeReset]=useState(0);
  const [refills,setRefills]=useState(initialRefills);
  const [refillVisit,setRefillVisit]=useState<SampleVisitId|"">("");
  const [visitPacket,setVisitPacket]=useState<PracticeVisitPacket|null>(null);
  const selectedReview=reviewSampleClaim(selected);
  const payment=samplePayment();
  const reviewed=Object.values(claims).filter(s=>s==="Reviewed").length;
  const pending=Object.values(claims).filter(s=>s==="Unreviewed").length;
  const blocked=Object.values(claims).filter(s=>s==="Needs resolution").length;
  const visitCount=Object.values(visits).filter(s=>s!=="Completed").length;
  const go=(next:View)=>{setView(next);setNotice("");window.history.replaceState(null,"","/workspace?view="+next);};
  const openRefills=(id:SampleVisitId)=>{setRefillVisit(id);go("refills");};
  const updateVisit=(id:SampleVisitId,expected:VisitStatus)=>{setVisits(old=>old[id]===expected?{...old,[id]:nextSampleVisitStatus(expected)}:old);setNotice("Sample visit status updated. No live appointment or message was sent.");};
  const openClaim=(id:SampleClaimId)=>{setSelected(id);go("claims");};
  const runChecks=()=>{const status=reviewStatus(selected);setClaims(current=>({...current,[selected]:status}));setNotice(status==="Checks passed"?"Sample checks passed. Review the findings before acknowledging.":"Sample claim is blocked or requires review. Resolve the findings before approval.");};
  const markReviewed=()=>{const status=acknowledgeSampleClaim(selected,claims[selected]);setClaims(current=>({...current,[selected]:status}));if(status==="Reviewed")setNotice("Marked reviewed in this sample workspace. Nothing was transmitted.");};
  const reset=()=>{setRefills(initialRefills());setRefillVisit("");setVisitPacket(null);setScribeReset(n=>n+1);setClaims(initialClaims());setVisits(initialVisits());setDocs([]);setShowAppeal(false);setReconciled(false);setSelected("CLM-001");setFilter("all");setNotice("Sample workspace reset.");};
  const queue=(compact=false)=><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Claim</th><th>Service</th><th>Review focus</th><th>Status</th><th><span className={styles.srOnly}>Action</span></th></tr></thead><tbody>{sampleClaims.filter(c=>compact||filter==="all"||claims[c.id]===filter).map(c=><tr key={c.id} className={view==="claims"&&selected===c.id?styles.selectedRow:undefined}><td><strong>{c.id}</strong></td><td>{c.service}</td><td>{c.issue}</td><td><Status status={claims[c.id]} tone={claimTone(claims[c.id])}/></td><td><button className={styles.textButton} onClick={()=>openClaim(c.id)} aria-label={"Review "+c.id}>Review →</button></td></tr>)}</tbody></table>{!compact&&!sampleClaims.some(c=>filter==="all"||claims[c.id]===filter)&&<p className={styles.empty}>No claims in this status.</p>}</div>;
  return <main className={styles.shell}>
    <aside className={styles.sidebar}>
      <Link href="/" className={styles.brand} aria-label="MAJClinic home"><span className={styles.logo}>M<span>+</span></span><div>MAJClinic<small>MAJ HEALTH GROUP</small></div></Link>
      <div className={styles.navCaption}>PRACTICE WORKSPACE</div>
      <nav className={styles.navigation} aria-label="Workspace navigation">{tabs.map(tab=><button key={tab.id} onClick={()=>{if(tab.id==="refills")setRefillVisit("");go(tab.id);}} aria-current={view===tab.id?"page":undefined} className={view===tab.id?styles.navActive:undefined}><span aria-hidden="true">{tab.icon}</span>{tab.label}</button>)}</nav>
      <div className={styles.sidebarFooter}><span className={styles.userBadge}>MC</span><div>Practice team<small>Sample workspace</small></div></div>
    </aside>
    <div className={styles.content}>
      <header className={styles.topbar}><div><Link href="/">MAJClinic</Link><span> / {tabs.find(t=>t.id===view)?.label}</span></div><button onClick={reset} className={styles.outlineButton}>Reset sample records</button></header>
      <div className={styles.main}>
        <div className={styles.safety}><span aria-hidden="true">ⓘ</span><p><strong>Sample-record workspace.</strong> Sample changes stay in this browser session. Practice voice may use the browser speech service. No real patient data, payer transmissions, bookings, video calls, prescriptions or payments.</p></div>
        {notice&&<div className={styles.feedback} role="status">{notice}</div>}
        {view==="overview"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>PRACTICE OVERVIEW</p><h1>Operations dashboard</h1><p>Manage the work behind each encounter.</p></div><span className={styles.date}>December 25, 2026 · Sample date</span></div>
          <div className={styles.metrics}>
            <button onClick={()=>go("claims")}><span>Unreviewed claims</span><strong>{pending}</strong><small>Open claims queue →</small></button>
            <button onClick={()=>go("claims")}><span>Needs resolution</span><strong>{blocked}</strong><small>Review findings →</small></button>
            <button onClick={()=>go("schedule")}><span>Open appointments</span><strong>{visitCount}</strong><small>View schedule →</small></button>
            <button onClick={()=>go("payments")}><span>Potential underpayment</span><strong>{money(payment.result.varianceCents??0)}</strong><small>Review reconciliation →</small></button>
          </div>
          <div className={styles.moduleCards}>{[["scribe","Clinical Scribe","Type or dictate notes"],["telehealth","Telehealth","Virtual visit workflow"],["schedule","Appointment scheduling","Manage sample visits"],["insurance","Insurance network","Payer families and verification"],["authorization","Prior authorization","Readiness and evidence review"],["recovery","Denial recovery","Review sample appeals"],["refills","Medication Refills",refills.filter(r=>isOpenRefill(r.status)).length+" open sample requests"]].map(([v,title,desc])=><button key={v} onClick={()=>go(v as View)}><strong>{title}</strong><small>{desc} →</small></button>)}</div>
          <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Claims work queue</h2><p>{reviewed} of {sampleClaims.length} sample claims acknowledged after checks.</p></div><button className={styles.primary} onClick={()=>go("claims")}>Open claims</button></div>{queue(true)}</section>
          <div className={styles.twoColumns}><section className={styles.panel}><h2>Today&apos;s schedule</h2><p className={styles.muted}>Fictional appointments</p>{sampleVisits.map(v=><div className={styles.listRow} key={v.id}><div><strong>{v.time} · {v.service}</strong><small>{v.method} · {v.id}</small></div><Status status={visits[v.id]} tone={visits[v.id]==="Completed"?"green":"slate"}/></div>)}<button className={styles.textButton} onClick={()=>go("schedule")}>Manage sample schedule →</button></section><section className={styles.panel}><h2>Documentation review</h2><p className={styles.muted}>{docs.length} of {documentationItems.length} items reviewed.</p><div className={styles.progress}><div style={{width:(docs.length/documentationItems.length*100)+"%"}}/></div>{documentationItems.map(item=><div className={styles.listRow} key={item}><span>{item}</span><Status status={docs.includes(item)?"Reviewed":"Pending"} tone={docs.includes(item)?"green":"slate"}/></div>)}<button className={styles.textButton} onClick={()=>go("documentation")}>Open documentation →</button><button className={styles.textButton} onClick={()=>go("scribe")}>Open Clinical Scribe →</button></section></div>
        </>}
        {view==="scribe"&&<SampleScribe key={scribeReset}/>}
        {view==="refills"&&<PracticeRefills key={scribeReset+"-"+refillVisit} rows={refills} onChange={setRefills} initialVisit={refillVisit} onEncounter={id=>go(id==="VIS-003"?"telehealth":"schedule")}/>}
        {view==="telehealth"&&<PracticeTelehealth key={scribeReset} visits={visits} onCheckIn={id=>updateVisit(id,"Scheduled")} onComplete={id=>updateVisit(id,"Checked in")} onSchedule={()=>go("schedule")} packet={visitPacket} onPacket={setVisitPacket} onBilling={()=>go("claims")} onRefills={openRefills}/>}
        {view==="insurance"&&<InsurancePractice/>}
        {view==="authorization"&&<AuthorizationPractice onOpen={()=>openClaim("CLM-002")}/>}
        {view==="labs"&&<LabsPractice/>}
        {view==="claims"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>REVENUE CYCLE</p><h1>Claims workspace</h1><p>Review sample claim evidence and identify potential issues.</p></div></div>
          {visitPacket&&<section className={styles.panel}><div className={styles.panelHeader}><div><h2>Linked encounter billing review · {visitPacket.visitId}</h2><p>Telehealth · reviewed unsigned fictional SOAP note</p></div><Status status="Review required" tone="amber"/></div>
          <div className={styles.scribeNote}>{Object.entries(visitPacket.note).map(([k,v])=><article key={k}><h3>{k}</h3><p>{v}</p></article>)}</div>
          <div className={styles.dictationWarning}><strong>Not a submitted claim.</strong><p>Verify signed documentation, exact payer/plan, eligibility, prior authorization, codes, telehealth modality, place of service, modifiers and enrollment. No claim details are inferred from the note.</p></div><button className={styles.outlineButton} onClick={()=>go("telehealth")}>Return to linked virtual visit</button></section>}
          <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Work queue</h2><p>Six fictional claims; no insurer records.</p></div><label className={styles.filter}><span>Filter status</span><select aria-label="Filter claim status" value={filter} onChange={e=>setFilter(e.target.value)}>{["all","Unreviewed","Needs resolution","Checks passed","Reviewed"].map(option=><option value={option} key={option}>{option==="all"?"All claims":option}</option>)}</select></label></div>{queue()}</section>
          <section className={styles.panel}><div className={styles.panelHeader}><div><h2>{selected} · {selectedReview.item.service}</h2><p>{selectedReview.item.issue} · Fictional payer and policy</p></div><Status status={claims[selected]} tone={claimTone(claims[selected])}/></div>
            <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Procedure</th><th>Diagnosis</th><th>Modifier</th><th>Service date</th><th>Units</th><th>Charge</th></tr></thead><tbody>{selectedReview.data.claim.lines.map((line,index)=><tr key={index}><td>{line.code}</td><td>{line.diagnoses.join(", ")}</td><td>{line.modifiers.join(", ")||"—"}</td><td>{line.date}</td><td>{line.units}</td><td>{money(line.chargeCents)}</td></tr>)}</tbody></table></div>
            <div className={styles.actions}><button className={styles.primary} onClick={runChecks}>Run claim review</button><button className={styles.outlineButton} onClick={markReviewed} disabled={claims[selected]!=="Checks passed"}>Acknowledge reviewed</button></div>
            {claims[selected]!=="Unreviewed"&&<div className={styles.results} aria-label="Claim review findings"><h3>Review findings</h3>{selectedReview.result.findings.map((finding,index)=><article className={styles.finding} key={index}><div className={styles.findingTitle}><strong>{finding.category.replaceAll("-"," ")}</strong><Status status={finding.severity} tone={finding.severity==="block"?"red":finding.severity==="review"?"amber":"green"}/></div><p>{finding.message}</p><small>{finding.correction}</small></article>)}<p className={styles.muted}>{selectedReview.result.note} All rule evidence is fictional.</p></div>}
            <Link href="/demo" className={styles.textButton}>Open advanced payer rules lab →</Link>
          </section>
        </>}
        {view==="schedule"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>PRACTICE OPERATIONS</p><h1>Appointment schedule</h1><p>Work through fictional appointment statuses.</p></div><span className={styles.date}>December 25, 2026 · Sample date</span></div>
          <section className={styles.panel}><h2>Today&apos;s appointments</h2><p className={styles.muted}>No notifications or bookings are sent.</p><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Time</th><th>Visit</th><th>Service</th><th>Location</th><th>Status</th><th>Action</th></tr></thead><tbody>{sampleVisits.map(v=><tr key={v.id}><td><strong>{v.time}</strong></td><td>{v.id}</td><td>{v.service}</td><td>{v.method}</td><td><Status status={visits[v.id]} tone={visits[v.id]==="Completed"?"green":"slate"}/></td><td><button className={styles.textButton} aria-label={"Refills for "+v.id} onClick={()=>openRefills(v.id)}>Refills →</button>{" "}{v.method==="Virtual"?<button className={styles.outlineButton} onClick={()=>go("telehealth")}>Open Telehealth</button>:<button className={styles.outlineButton} disabled={visits[v.id]==="Completed"} aria-label={(visits[v.id]==="Scheduled"?"Check in ":"Complete ")+v.id} onClick={()=>updateVisit(v.id,visits[v.id])}>{visits[v.id]==="Scheduled"?"Check in":visits[v.id]==="Checked in"?"Complete":"Completed"}</button>}</td></tr>)}</tbody></table></div></section>
          <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Virtual care & scheduling connections</h2><p>Live provider calendars and telehealth connections require verified clinic access.</p></div><Status status="Not connected" tone="amber"/></div><button className={styles.primary} onClick={()=>go("telehealth")}>Open Telehealth workspace</button></section>
        </>}
        {view==="documentation"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>CLINICAL DOCUMENTATION</p><h1>Encounter review</h1><p>Organize a fictional chart review without entering clinical information.</p></div></div>
          <section className={styles.panel}><h2>ENC-001 · Documentation checklist</h2><p className={styles.muted}>A sample encounter. This checklist is not proof of clinical documentation.</p><div className={styles.progress}><div style={{width:(docs.length/documentationItems.length*100)+"%"}}/></div><p>{docs.length} of {documentationItems.length} reviewed</p><div className={styles.checklist}>{documentationItems.map(item=><label key={item}><input type="checkbox" checked={docs.includes(item)} onChange={e=>setDocs(old=>e.target.checked?[...old,item]:old.filter(x=>x!==item))}/><span>{item}</span><Status status={docs.includes(item)?"Reviewed":"Pending"} tone={docs.includes(item)?"green":"slate"}/></label>)}</div><p className={styles.muted}>A checklist acknowledgment does not change or approve a claim.</p><button className={styles.primary} onClick={()=>go("claims")}>Review related claims</button><button className={styles.outlineButton} onClick={()=>go("scribe")}>Open Clinical Scribe</button></section>
        </>}
        {view==="recovery"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>REVENUE CYCLE</p><h1>Denial recovery</h1><p>Review a fictional denial and prepare an unsigned appeal for professional review.</p></div><Status status="Sample only" tone="amber"/></div>
          <section className={styles.panel}><h2>Illustrative documentation denial</h2><p className={styles.muted}>No actual payer decision, recovery or submission.</p><button className={styles.primary} onClick={()=>setShowAppeal(x=>!x)}>{showAppeal?"Hide appeal draft":"Prepare sample appeal"}</button>{showAppeal&&<div className={styles.appeal}><h3>Appeal draft</h3><p>Fictional deadline: {payment.appeal.deadline??"Unknown"}</p><pre>{payment.appeal.draft}</pre><p>{payment.appeal.note}</p></div>}<div className={styles.actions}><button className={styles.outlineButton} onClick={()=>go("claims")}>Open denial and claim checks</button><button className={styles.outlineButton} onClick={()=>go("payments")}>Review reimbursement</button></div></section>
        </>}
        {view==="payments"&&<>
          <div className={styles.heading}><div><p className={styles.kicker}>PAYMENT RECONCILIATION</p><h1>Reimbursement review</h1><p>Compare a fictional remittance with a fictional contract rate.</p></div></div>
          <div className={styles.metrics}><div><span>Expected payer amount</span><strong>{money(payment.evidence.expectedPayerCents)}</strong><small>Sample contract</small></div><div><span>Reported remittance</span><strong>{money(payment.evidence.actualPayerCents)}</strong><small>Sample ERA</small></div><div><span>Potential variance</span><strong>{money(payment.result.varianceCents??0)}</strong><small>Review required</small></div><div><span>Bank settlement</span><strong>Unverified</strong><small>No real funds</small></div></div>
          <section className={styles.panel}><div className={styles.panelHeader}><div><h2>Remittance discrepancy</h2><p>{payment.result.note}</p></div><Status status={reconciled?"Reviewed":"Needs review"} tone={reconciled?"green":"amber"}/></div><div className={styles.actions}><button className={styles.primary} onClick={()=>{setReconciled(true);setNotice("Sample discrepancy acknowledged. No payment or settlement was recorded.");}} disabled={reconciled}>Acknowledge discrepancy</button><button className={styles.outlineButton} onClick={()=>setShowAppeal(x=>!x)}>{showAppeal?"Hide appeal draft":"Prepare appeal draft"}</button></div>{showAppeal&&<div className={styles.appeal}><h3>Appeal draft for professional review</h3><p>Sample deadline: {payment.appeal.deadline??"Unknown"}</p><pre>{payment.appeal.draft}</pre><p className={styles.muted}>{payment.appeal.note}</p></div>}</section>
        </>}
      </div>
    </div>
  </main>;
}

