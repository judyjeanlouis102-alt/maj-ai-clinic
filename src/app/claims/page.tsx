"use client";

import { useState } from "react";

type Correction = {
original: string;
decision: string;
corrected: string;
reason: string;
approvalProbability: number;
};

type Result = {
status: string;
specialty: string;
payer: string;
finalDecision: string;
approvalProbability: number;
riskLevel: string;
popupWarning?: string;
missingClinicalInfo?: string[];
addedDocumentation?: string;
recoverableRevenue?: number;
denialAvoided?: number;
corrections: Correction[];
correctedClaim: string;
appealLetter: {
subject: string;
body: string;
};
pdfText: {
correctedClaim: string;
appealLetter: string;
};
};

export default function ClaimsPage() {
const [input, setInput] = useState("");
const [result, setResult] = useState<Result | null>(null);
const [loading, setLoading] = useState(false);

const runAnalysis = async () => {
try {
if (!input.trim()) {
alert("Please paste a claim first");
return;
}

setLoading(true);
setResult(null);

const res = await fetch("/api/analyze", {
method: "POST",
headers: { "Content-Type": "application/json" },
body: JSON.stringify({ text: input }),
});

const raw = await res.text();

let data;
try {
data = JSON.parse(raw);
} catch {
console.error(raw);
alert("Backend returned HTML. API route is broken.");
return;
}

if (!res.ok) {
alert(data?.error || "Analysis failed");
return;
}

setResult(data);

if (data.popupWarning || data.missingClinicalInfo?.length) {
alert(
`${data.popupWarning || "Clinical documentation gaps detected."}\n\nMissing clinical information:\n- ${
data.missingClinicalInfo?.join("\n- ") || "None listed"
}`
);
}
} catch (err: any) {
alert(err.message || "Something went wrong");
} finally {
setLoading(false);
}
};

const copyText = async (text: string) => {
await navigator.clipboard.writeText(text);
alert("Copied");
};

const saveAsPdf = (title: string, content: string) => {
const win = window.open("", "_blank");

if (!win) {
alert("Popup blocked. Allow popups to save PDF.");
return;
}

win.document.write(`
<html>
<head>
<title>${title}</title>
<style>
body {
font-family: Arial, sans-serif;
padding: 40px;
line-height: 1.6;
color: #0f172a;
}
h1 {
color: #0f172a;
}
pre {
white-space: pre-wrap;
font-family: Arial, sans-serif;
}
</style>
</head>
<body>
<h1>${title}</h1>
<pre>${content.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>
<script>
window.onload = function() {
window.print();
}
</script>
</body>
</html>
`);

win.document.close();
};

return (
<main
style={{
minHeight: "100vh",
background:
"linear-gradient(135deg, #eaf4ff 0%, #f8fbff 45%, #ffffff 100%)",
padding: 28,
fontFamily: "Inter, Arial, sans-serif",
color: "#0f172a",
}}
>
<div style={{ maxWidth: 1550, margin: "0 auto" }}>
<header style={{ marginBottom: 24 }}>
<div
style={{
fontSize: 13,
fontWeight: 900,
color: "#2563eb",
letterSpacing: 2,
}}
>
MAJ AI CLINIC
</div>

<h1 style={{ fontSize: 44, margin: "8px 0", fontWeight: 950 }}>
Claim Recovery Console
</h1>

<p style={{ color: "#64748b", fontSize: 16 }}>
Corrected claim, CPT logic, recoverable revenue, denial avoided,
appeal letter, clinical documentation gaps, and PDF-ready outputs.
</p>
</header>

<section
style={{
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 24,
}}
>
<div style={cardStyle}>
<Label>CLAIM INTAKE</Label>

<h2 style={titleStyle}>Paste Claim / Denial Text</h2>

<p style={mutedStyle}>
Paste denied claim, payer denial, EOB, and clinical documentation.
</p>

<textarea
value={input}
onChange={(e) => setInput(e.target.value)}
placeholder="Paste claim here..."
style={{
width: "100%",
minHeight: 520,
marginTop: 18,
padding: 18,
borderRadius: 20,
border: "1px solid #cbd5e1",
fontSize: 15,
lineHeight: 1.7,
resize: "vertical",
boxSizing: "border-box",
}}
/>

<div style={{ marginTop: 10, color: "#64748b", fontWeight: 700 }}>
Characters detected: {input.length}
</div>

<button
onClick={runAnalysis}
disabled={loading}
style={{
marginTop: 18,
width: "100%",
padding: "18px 20px",
border: "none",
borderRadius: 18,
background: loading
? "#94a3b8"
: "linear-gradient(135deg, #2563eb, #1d4ed8)",
color: "white",
fontWeight: 950,
fontSize: 16,
cursor: loading ? "not-allowed" : "pointer",
}}
>
{loading ? "Analyzing..." : "Run Full Analysis"}
</button>
</div>

<div style={cardStyle}>
<Label>AI OUTPUT</Label>

<h2 style={titleStyle}>Correction Engine Result</h2>

<p style={mutedStyle}>
Corrected claim, appeal letter, revenue estimate, and approval
probability will appear here.
</p>

{!result && (
<div style={emptyBox}>
{loading ? "Analyzing claim..." : "No result yet."}
</div>
)}

{result && (
<div style={{ display: "grid", gap: 16, marginTop: 18 }}>
<InfoRow label="Specialty" value={result.specialty} />
<InfoRow label="Payer" value={result.payer} />
<InfoRow label="Final Decision" value={result.finalDecision} />
<InfoRow
label="Approval Probability"
value={`${result.approvalProbability}%`}
/>
<InfoRow label="Risk Level" value={result.riskLevel} />

<div
style={{
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 16,
marginTop: 10,
}}
>
<div
style={{
padding: 22,
borderRadius: 20,
background:
"linear-gradient(135deg, #ecfdf5, #d1fae5)",
border: "1px solid #86efac",
color: "#047857",
boxShadow: "0 12px 30px rgba(4,120,87,0.12)",
}}
>
<div
style={{
fontSize: 13,
fontWeight: 900,
letterSpacing: 1,
}}
>
💰 RECOVERABLE REVENUE
</div>

<div
style={{
fontSize: 34,
fontWeight: 950,
marginTop: 8,
}}
>
${result.recoverableRevenue?.toLocaleString() || "0"}
</div>

<div style={{ marginTop: 8, fontWeight: 700 }}>
Estimated money that may be recovered after correction.
</div>
</div>

<div
style={{
padding: 22,
borderRadius: 20,
background:
"linear-gradient(135deg, #fff7ed, #ffedd5)",
border: "1px solid #fdba74",
color: "#9a3412",
boxShadow: "0 12px 30px rgba(154,52,18,0.12)",
}}
>
<div
style={{
fontSize: 13,
fontWeight: 900,
letterSpacing: 1,
}}
>
💸 MONEY AT RISK
</div>

<div
style={{
fontSize: 34,
fontWeight: 950,
marginTop: 8,
}}
>
${result.denialAvoided?.toLocaleString() || "0"}
</div>

<div style={{ marginTop: 8, fontWeight: 700 }}>
Estimated money that could be lost if not corrected.
</div>
</div>
</div>

{result.popupWarning && (
<div
style={{
padding: 16,
background: "#fff7ed",
border: "1px solid #fed7aa",
borderRadius: 16,
color: "#9a3412",
fontWeight: 800,
}}
>
⚠️ {result.popupWarning}
</div>
)}

<button
onClick={() => copyText(JSON.stringify(result, null, 2))}
style={secondaryButton}
>
Copy Full JSON Output
</button>
</div>
)}
</div>
</section>

{result && (
<>
<section style={wideCard}>
<Label>REVENUE IMPACT</Label>

<h2 style={titleStyle}>Money That Could Be Made / Lost</h2>

<div
style={{
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 18,
marginTop: 18,
}}
>
<div
style={{
padding: 28,
borderRadius: 24,
background:
"linear-gradient(135deg, #ecfdf5, #dcfce7)",
border: "1px solid #86efac",
color: "#047857",
}}
>
<div style={{ fontSize: 14, fontWeight: 900 }}>
💰 RECOVERABLE REVENUE
</div>
<div style={{ fontSize: 48, fontWeight: 950, marginTop: 8 }}>
${result.recoverableRevenue?.toLocaleString() || "0"}
</div>
<p style={{ fontWeight: 700 }}>
Estimated revenue recoverable from the corrected claim.
</p>
</div>

<div
style={{
padding: 28,
borderRadius: 24,
background:
"linear-gradient(135deg, #fff7ed, #ffedd5)",
border: "1px solid #fdba74",
color: "#9a3412",
}}
>
<div style={{ fontSize: 14, fontWeight: 900 }}>
💸 DENIAL AVOIDED / MONEY AT RISK
</div>
<div style={{ fontSize: 48, fontWeight: 950, marginTop: 8 }}>
${result.denialAvoided?.toLocaleString() || "0"}
</div>
<p style={{ fontWeight: 700 }}>
Estimated money that could remain unpaid if not corrected.
</p>
</div>
</div>
</section>

<section style={wideCard}>
<Label>CPT CORRECTION MATRIX</Label>

<h2 style={titleStyle}>Corrections Made</h2>

<div style={{ display: "grid", gap: 14, marginTop: 18 }}>
{result.corrections.map((c, i) => (
<div key={i} style={lineCard}>
<strong>{c.original}</strong>

<div
style={{
fontWeight: 900,
color: "#1d4ed8",
marginTop: 8,
}}
>
{c.decision} → {c.corrected}
</div>

<p>{c.reason}</p>

<strong>
Approval Probability: {c.approvalProbability}%
</strong>
</div>
))}
</div>
</section>

<section style={wideCard}>
<Label>CLINICAL DOCUMENTATION GAP ALERT</Label>

<h2 style={titleStyle}>Missing Patient-Specific Information</h2>

{result.missingClinicalInfo?.length ? (
<ul
style={{
background: "#fff7ed",
border: "1px solid #fed7aa",
borderRadius: 18,
padding: 24,
color: "#9a3412",
lineHeight: 1.8,
fontWeight: 700,
}}
>
{result.missingClinicalInfo.map((item, i) => (
<li key={i}>{item}</li>
))}
</ul>
) : (
<p>No major missing clinical information detected.</p>
)}

<h2 style={titleStyle}>Added Documentation to Improve Approval</h2>

<pre style={preStyle}>
{result.addedDocumentation ||
"No added documentation returned."}
</pre>

<button
onClick={() => copyText(result.addedDocumentation || "")}
style={secondaryButton}
>
Copy Added Documentation
</button>
</section>

<section style={grid2}>
<div style={cardStyle}>
<Label>UPDATED CLAIM</Label>

<h2 style={titleStyle}>Submission-Ready Corrected Claim</h2>

<pre style={preStyle}>{result.correctedClaim}</pre>

<button
onClick={() => copyText(result.correctedClaim)}
style={secondaryButton}
>
Copy Updated Claim
</button>
</div>

<div style={cardStyle}>
<Label>APPEAL LETTER</Label>

<h2 style={titleStyle}>Payer-Facing Appeal Letter</h2>

<pre style={preStyle}>
{`Subject: ${result.appealLetter.subject}\n\n${result.appealLetter.body}`}
</pre>

<button
onClick={() =>
copyText(
`Subject: ${result.appealLetter.subject}\n\n${result.appealLetter.body}`
)
}
style={secondaryButton}
>
Copy Appeal Letter
</button>
</div>
</section>

<section style={wideCard}>
<Label>PDF CENTER</Label>

<h2 style={titleStyle}>Download / Save as PDF</h2>

<p style={mutedStyle}>
Click a button, then choose “Save as PDF” in the print window.
</p>

<div
style={{
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 14,
}}
>
<button
onClick={() =>
saveAsPdf("Corrected Claim", result.pdfText.correctedClaim)
}
style={primaryButton}
>
Save Updated Claim as PDF
</button>

<button
onClick={() =>
saveAsPdf("Appeal Letter", result.pdfText.appealLetter)
}
style={primaryButton}
>
Save Appeal Letter as PDF
</button>
</div>
</section>
</>
)}
</div>
</main>
);
}

function Label({ children }: { children: React.ReactNode }) {
return (
<div
style={{
fontSize: 12,
fontWeight: 900,
color: "#64748b",
letterSpacing: 1.5,
}}
>
{children}
</div>
);
}

function InfoRow({ label, value }: { label: string; value: string }) {
return (
<div
style={{
padding: 14,
background: "#f8fafc",
borderRadius: 14,
border: "1px solid #e2e8f0",
}}
>
<strong>{label}:</strong> {value}
</div>
);
}

const cardStyle: React.CSSProperties = {
background: "rgba(255,255,255,0.94)",
border: "1px solid #dbeafe",
borderRadius: 28,
padding: 24,
boxShadow: "0 24px 60px rgba(15, 23, 42, 0.08)",
};

const wideCard: React.CSSProperties = {
...cardStyle,
marginTop: 24,
};

const grid2: React.CSSProperties = {
marginTop: 24,
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 24,
};

const titleStyle: React.CSSProperties = {
margin: "8px 0 0",
fontSize: 32,
fontWeight: 950,
};

const mutedStyle: React.CSSProperties = {
color: "#64748b",
fontSize: 15,
};

const emptyBox: React.CSSProperties = {
marginTop: 18,
minHeight: 520,
background: "#f8fafc",
border: "1px solid #e2e8f0",
borderRadius: 20,
padding: 22,
color: "#64748b",
};

const preStyle: React.CSSProperties = {
whiteSpace: "pre-wrap",
background: "#f8fafc",
border: "1px solid #e2e8f0",
borderRadius: 18,
padding: 18,
minHeight: 300,
maxHeight: 620,
overflowY: "auto",
lineHeight: 1.7,
fontSize: 14,
};

const lineCard: React.CSSProperties = {
padding: 18,
background: "#f8fafc",
border: "1px solid #e2e8f0",
borderRadius: 18,
};

const primaryButton: React.CSSProperties = {
padding: "16px 20px",
border: "none",
borderRadius: 16,
background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
color: "white",
fontWeight: 900,
fontSize: 15,
cursor: "pointer",
};

const secondaryButton: React.CSSProperties = {
...primaryButton,
background: "#06b6d4",
marginTop: 14,
};