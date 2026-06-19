"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function TelehealthContent() {
const searchParams = useSearchParams();
const appointmentId = searchParams.get("appointment");

return (
<main
style={{
minHeight: "100vh",
background: "#0f172a",
color: "white",
display: "grid",
placeItems: "center",
fontFamily: "Inter, Arial, sans-serif",
padding: 30,
}}
>
<section
style={{
width: "100%",
maxWidth: 1000,
borderRadius: 30,
padding: 40,
background: "rgba(255,255,255,0.08)",
border: "1px solid rgba(255,255,255,0.14)",
textAlign: "center",
}}
>
<p style={{ color: "#93c5fd", fontWeight: 900, letterSpacing: 2 }}>
MAJ HEALTHCARE OS
</p>

<h1 style={{ fontSize: 52, margin: 0 }}>Telehealth Visit Room</h1>

<p style={{ color: "#cbd5e1", fontSize: 18 }}>
Appointment ID: {appointmentId || "Not found"}
</p>

<div
style={{
marginTop: 30,
borderRadius: 24,
overflow: "hidden",
background: "#020617",
border: "1px solid rgba(255,255,255,0.14)",
height: "70vh",
}}
>
{appointmentId ? (
<iframe
src={`https://meet.jit.si/maj-care-${appointmentId}`}
allow="camera; microphone; fullscreen; display-capture"
style={{
width: "100%",
height: "100%",
border: "none",
}}
/>
) : (
<div style={{ padding: 60 }}>
<h2>No appointment found</h2>
<p style={{ color: "#94a3b8" }}>
Please open telehealth from an appointment link.
</p>
</div>
)}
</div>
</section>
</main>
);
}

export default function TelehealthPage() {
return (
<Suspense fallback={<div>Loading telehealth...</div>}>
<TelehealthContent />
</Suspense>
);
}