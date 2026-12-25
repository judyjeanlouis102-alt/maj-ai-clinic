"use client";
import Link from "next/link";
import {useState} from "react";
import {evaluateClaim,assessPayment,prepareAppeal} from "@/lib/payer-rules";
import {demoScenario,DEMO_DATE} from "@/lib/payer-rules-demo";
const navy="#14233c", gold="#dfbf79";
const scenarios=[["clean","Complete synthetic claim"],["plan","Wrong or ambiguous payer plan"],["code","Invalid procedure, diagnosis, modifier"],["authorization","Missing prior authorization and documentation"],["filing","Missed filing deadline"],["bundle","Same-day bundled procedures"]];
const panel={background:"white",border:"1px solid #e2e8f0",borderRadius:14,padding:20,marginBottom:14};
export default function PayerRulesLab({ backHref = "/", backLabel = "MAJClinic home" }: {backHref?:string;backLabel?:string}){
 const [scenario,setScenario]=useState("clean"), [run,setRun]=useState(false);
 const data=demoScenario(scenario);
 const findings=evaluateClaim(data.claim,data.evidence,data.pack,DEMO_DATE,"synthetic");
 const payment=assessPayment(data.payment,"synthetic");
 const appeal=prepareAppeal(data.denial,data.pack,data.evidence.scope,DEMO_DATE,"synthetic");
 return <main style={{background:"#f1f5f9",color:navy,minHeight:"100vh",padding:"clamp(12px,4vw,44px)"}}>
  <div style={{maxWidth:1050,margin:"auto"}}>
   <Link href={backHref}>← {backLabel}</Link>
   <header style={{...panel,background:navy,color:"white",marginTop:16,padding:28}}>
    <p style={{color:gold,fontWeight:700}}>MAJCLINIC | BILLING INTELLIGENCE</p>
    <h1 style={{fontSize:"clamp(27px,4vw,38px)",fontWeight:700}}>Payer rules lab</h1>
    <p>Test the engine with six fictional scenarios. No patient data, live payer policies, network calls, or claim transmission.</p>
   </header>
   <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Pre-submission claim review</h2>
    <label htmlFor="scenario">Choose a synthetic scenario</label>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"10px 0"}}>
     <select id="scenario" value={scenario} onChange={e=>{setScenario(e.target.value);setRun(false);}} style={{border:"1px solid #cbd5e1",padding:12,borderRadius:8,flex:"1 1 210px",minWidth:0,maxWidth:"100%",width:"100%"}}>{scenarios.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
     <button onClick={()=>setRun(true)} style={{background:navy,color:"white",fontWeight:700,padding:"12px 18px",borderRadius:8}}>Run payer checks</button>
    </div>
    <p>Demo payer: {data.claim.payerId} · Plan: {data.evidence.scope.planId} · As of {DEMO_DATE}</p>
    <div style={{overflowX:"auto",maxWidth:"100%"}}><table style={{width:"100%",textAlign:"left",fontSize:14,marginTop:12}}><thead><tr>{["Service","Diagnosis","Modifier","DOS","Units","Charge"].map(x=><th key={x} style={{padding:8}}>{x}</th>)}</tr></thead><tbody>{data.claim.lines.map((l,i)=><tr key={i} style={{borderTop:"1px solid #e2e8f0"}}><td style={{padding:8}}>{l.code}</td><td>{l.diagnoses.join(", ")}</td><td>{l.modifiers.join(", ")||"—"}</td><td>{l.date}</td><td>{l.units}</td><td>${(l.chargeCents/100).toFixed(2)}</td></tr>)}</tbody></table></div>
   </section>
   {run&&<><section style={panel} aria-live="polite"><h2 style={{fontSize:22,fontWeight:700}}>Review results</h2>
    <p style={{fontWeight:700,color:findings.status==="RULE_CHECKS_PASSED"?"#166534":findings.status==="BLOCKED"?"#991b1b":"#92400e"}}>{findings.status.replaceAll("_"," ")} · {findings.findings.filter(f=>f.severity!=="info").length} unresolved findings</p>
    {findings.findings.map((f,i)=><article key={i} style={{padding:12,borderLeft:"4px solid "+(f.severity==="block"?"#b91c1c":f.severity==="review"?"#b45309":"#15803d"),background:"#f8fafc",marginTop:10,borderRadius:7}}><strong>{f.category.toUpperCase()} · {f.severity.toUpperCase()}{f.line!==undefined?" · Line "+(f.line+1):""}</strong><p>{f.message}</p><p style={{fontSize:14,color:"#475569"}}>{f.correction}</p>{f.source&&<p style={{fontSize:12}}>Source: synthetic fixture (not real payer policy)</p>}</article>)}
    <p style={{marginTop:12}}>{findings.note}</p>
   </section>
   <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Reimbursement review</h2><p>Example expected payer payment: ${(data.payment.expectedPayerCents/100).toFixed(2)} · Reported ERA: ${(data.payment.actualPayerCents/100).toFixed(2)}</p><p style={{fontWeight:700,color:"#92400e"}}>{payment.status.replaceAll("_"," ")}: ${((payment.varianceCents??0)/100).toFixed(2)}</p><p>{payment.note}</p></section>
   <section style={panel}><h2 style={{fontSize:22,fontWeight:700}}>Appeal draft for professional review</h2><p>Example deadline: {appeal.deadline??"Unknown"}</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",background:"#f8fafc",padding:14,borderRadius:8}}>{appeal.draft}</pre><p>{appeal.note}</p></section></>}
   <section style={panel}><h2 style={{fontSize:20,fontWeight:700}}>Live integration remains disabled</h2><p>Real claims require an approved exact payer/plan registry, date-versioned licensed code sets, independently verified documentation, contract rates, vendor validation and actual enrollment.</p></section>
  </div>
 </main>;
}
