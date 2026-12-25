import Link from "next/link";

export default function TelehealthPage() {
  return <main style={{minHeight:"100vh",background:"#f1f5f9",padding:32,color:"#14233c"}}>
    <section style={{maxWidth:720,margin:"auto",background:"white",padding:32,borderRadius:12}}>
      <Link href="/dashboard">← Command Center</Link>
      <h1 style={{fontSize:32,fontWeight:700,margin:"20px 0"}}>Telehealth temporarily unavailable</h1>
      <p>Telehealth requires a privacy-approved video vendor, authenticated clinic and patient access, and verified appointment-specific invitations. This page does not start a video session or disclose appointment identifiers.</p>
    </section>
  </main>;
}
