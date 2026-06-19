"use client";

import { useState } from "react";

export default function LabsPage() {
const [labText, setLabText] = useState("");
const [result, setResult] = useState("");
const [loading, setLoading] = useState(false);

async function analyzeLabs() {
setLoading(true);
setResult("");

try {
const response = await fetch("/api/labs/analyze", {
method: "POST",
headers: {
"Content-Type": "application/json",
},
body: JSON.stringify({ labText }),
});

const data = await response.json();

if (!response.ok) {
setResult(data.error || "Something went wrong.");
} else {
setResult(data.explanation || "No explanation returned.");
}
} catch (error) {
console.error("FRONTEND ERROR:", error);
setResult("Failed to connect to the server.");
} finally {
setLoading(false);
}
}

return (
<main style={{ maxWidth: "900px", margin: "40px auto", padding: "24px" }}>
<div
style={{
border: "1px solid #ddd",
borderRadius: "20px",
padding: "24px",
background: "white",
}}
>
<h1 style={{ fontSize: "48px", fontWeight: 700, marginBottom: "12px" }}>
Labs AI Analyzer
</h1>

<p style={{ fontSize: "24px", marginBottom: "24px", color: "#666" }}>
Paste lab results below and get an AI-friendly explanation
</p>

<textarea
value={labText}
onChange={(e) => setLabText(e.target.value)}
placeholder="Example: Glucose 300 mg/dL"
style={{
width: "100%",
minHeight: "220px",
borderRadius: "20px",
border: "1px solid #ccc",
padding: "20px",
fontSize: "28px",
marginBottom: "24px",
}}
/>

<button
onClick={analyzeLabs}
disabled={loading}
style={{
background: "#4b5563",
color: "white",
border: "none",
borderRadius: "16px",
padding: "16px 24px",
fontSize: "24px",
cursor: "pointer",
marginBottom: "24px",
}}
>
{loading ? "Analyzing..." : "Analyze Labs"}
</button>

<div
style={{
minHeight: "80px",
border: "1px solid #ddd",
borderRadius: "16px",
padding: "20px",
fontSize: "24px",
color: "#444",
whiteSpace: "pre-wrap",
}}
>
{result}
</div>
</div>
</main>
);
}