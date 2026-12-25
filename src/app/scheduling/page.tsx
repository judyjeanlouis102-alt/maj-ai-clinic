import Link from "next/link";

export default function SchedulingPage() {
  return <main style={{minHeight:"100vh",background:"#f1f5f9",padding:32,color:"#14233c"}}>
    <section style={{maxWidth:720,margin:"auto",background:"white",padding:32,borderRadius:12}}>
      <Link href="/dashboard">← Command Center</Link>
      <h1 style={{fontSize:32,fontWeight:700,margin:"20px 0"}}>Scheduling temporarily unavailable</h1>
      <p>Scheduling requires verified MAJ Care Connect clinic membership, organization-scoped appointment permissions and a secure notification provider. No appointments are loaded or changed by this page.</p>
    </section>
  </main>;
}
