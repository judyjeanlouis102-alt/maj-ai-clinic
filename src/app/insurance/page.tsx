"use client";
import { useState } from "react";
import Link from "next/link";
import { PAYER_FAMILIES } from "@/lib/insurance-network";

export default function InsurancePage() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(test = false) {
    setBusy(true); setMessage(""); setResult(null);
    try {
      const response = await fetch(test ? "/api/insurance/eligibility-test" : "/api/insurance/payers?query=" + encodeURIComponent(query), { method: test ? "POST" : "GET" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Request failed.");
      setResult(body);
      setMessage(test ? "Synthetic 270/271 response — not actual patient benefits." : "Directory results — plan enrollment must be checked.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed.");
    } finally { setBusy(false); }
  }
  return <main style={{minHeight:"100vh",background:"#f1f5f9",color:"#14233c",padding:"clamp(16px,4vw,48px)",fontFamily:"Arial,sans-serif"}}>
    <div style={{maxWidth:1100,margin:"auto"}}>
      <Link href="/dashboard" style={{color:"#245a85"}}>← Command Center</Link>
      <header style={{background:"#12243d",color:"white",padding:28,borderRadius:16,margin:"20px 0"}}>
        <p style={{fontSize:12,color:"#dbbd7b",letterSpacing:2}}>MAJ HEALTHCARE OS</p>
        <h1 style={{fontSize:"clamp(24px,4vw,40px)",fontWeight:700}}>Insurance network workspace</h1>
        <p>Search the clearinghouse payer directory and test eligibility using a synthetic record. Live patient transactions are not enabled.</p>
      </header>
      <section style={{background:"white",padding:24,borderRadius:12,marginBottom:16}}>
        <h2 style={{fontSize:22,fontWeight:700}}>Payer network search</h2>
        <p style={{color:"#52647a",margin:"8px 0"}}>Search by exact payer name or ID from the member card; a family name alone does not determine routing.</p>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <input aria-label="Payer name or ID" value={query} onChange={e=>setQuery(e.target.value)} maxLength={120} placeholder="Search payer name or ID" style={{flex:"1 1 230px",padding:12,border:"1px solid #cbd5e1",borderRadius:8}}/>
          <button disabled={busy||query.trim().length<2} onClick={()=>run()} style={{background:"#12243d",color:"white",padding:"12px 18px",borderRadius:8}}>Search network</button>
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:16}}>
          {PAYER_FAMILIES.filter(x=>x!=="Self-Pay"&&x!=="Other").map(x=><button key={x} onClick={()=>setQuery(x)} style={{border:"1px solid #cbd5e1",borderRadius:20,padding:"6px 12px"}}>{x}</button>)}
        </div>
      </section>
      <section style={{background:"white",padding:24,borderRadius:12,marginBottom:16}}>
        <h2 style={{fontSize:22,fontWeight:700}}>Eligibility sandbox</h2>
        <p style={{margin:"8px 0",color:"#52647a"}}>Runs the documented synthetic example only. No patient data entry. Requires a verified test key; never submits a claim.</p>
        <button disabled={busy} onClick={()=>run(true)} style={{background:"#dfbf79",color:"#14233c",padding:"12px 18px",borderRadius:8,fontWeight:700}}>Run synthetic eligibility check</button>
      </section>
      {busy&&<p role="status">Connecting…</p>}
      {message&&<p role="status" style={{padding:16,background:"white",borderRadius:8}}>{message}</p>}
      {result!==null&&<pre style={{background:"#12243d",color:"#fff",padding:16,borderRadius:10,overflow:"auto",whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:520}}>{JSON.stringify(result,null,2)}</pre>}
      <section style={{background:"white",padding:24,borderRadius:12,marginTop:16}}>
        <h2 style={{fontSize:22,fontWeight:700}}>Transaction readiness</h2>
        <ul style={{lineHeight:2,listStyle:"disc",paddingLeft:20}}>
          <li>270/271 eligibility: test integration implemented; credentials pending.</li>
          <li>837P submission, vendor claim status, 835 ERA matching and enrollment verification: guarded billing workflow developed; sandbox and live vendor verification pending.</li>
          <li>Prior authorization: member/plan-specific policy and submission channel must be verified.</li>
        </ul>
        <Link href="/billing" style={{color:"#245a85",display:"block",margin:"12px 0"}}>Open billing readiness workspace</Link>
        <a href="https://www.stedi.com/payers" target="_blank" rel="noreferrer" style={{color:"#245a85"}}>Clearinghouse payer network</a>
      </section>
    </div>
  </main>;
}
