"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import Link from "next/link";

const syntheticOnly = process.env.NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY === "1";
const supabase = createBrowserClient(
process.env.NEXT_PUBLIC_SUPABASE_URL!,
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LoginPage() {
const router = useRouter();

const [mode, setMode] = useState<"login" | "signup">("login");
const [email, setEmail] = useState("");
const [password, setPassword] = useState("");

const [loading, setLoading] = useState(false);
const [message, setMessage] = useState("");

async function handleAuth() {
setLoading(true);
setMessage("");

try {
if (mode === "login" || syntheticOnly) {
const { data, error } = await supabase.auth.signInWithPassword({
email,
password,
});

if (error) {
setMessage(error.message);
return;
}

if (data.session) {
router.replace("/dashboard");
router.refresh();
return;
}

setMessage("Login succeeded, but no session was created.");
} else {
const { error } = await supabase.auth.signUp({
email,
password,
});

if (error) {
setMessage(error.message);
return;
}

setMessage("Account created. Check your email if confirmation is required.");
}
} finally {
setLoading(false);
}
}

return (
<main style={styles.page}>
<section style={styles.left}>
<Link href="/" style={styles.backLink}>
← Back to MAJ Healthcare OS
</Link>

<div style={styles.logo}>M</div>
<p style={styles.kicker}>MAJ HEALTHCARE OS</p>

<h1 style={styles.heroTitle}>
One workspace for scheduling, claims, and clinical documentation.
</h1>

<p style={styles.heroText}>
Access your AI healthcare operating system for denial recovery, prior
authorization, medical necessity letters, SOAP notes, and clinic
workflows.
</p>

<div style={styles.featureGrid}>
<Feature title="Claims AI" text="Audit payer documentation." />
<Feature title="Risk Scanner" text="Flag missing items early." />
<Feature title="Scheduling" text="Prepare booking workflows." />
<Feature title="Clinical Docs" text="Generate notes and letters." />
</div>
</section>

<section style={styles.right}>
<div style={styles.card}>
<p style={styles.kicker}>SECURE ACCESS</p>
<h2 style={styles.title}>Welcome back</h2>
<p style={styles.subtitle}>
Sign in to access your healthcare automation dashboard.
</p>

<div style={styles.tabs}>
<button
type="button"
style={mode === "login" ? styles.activeTab : styles.tab}
onClick={() => setMode("login")}
>
Login
</button>

{!syntheticOnly && <button
type="button"
style={mode === "signup" ? styles.activeTab : styles.tab}
onClick={() => setMode("signup")}
>
Sign Up
</button>}
</div>

<label style={styles.label}>Email</label>
<input
style={styles.input}
type="email"
placeholder="clinic@email.com"
value={email}
onChange={(e) => setEmail(e.target.value)}
/>

<label style={styles.label}>Password</label>
<input
style={styles.input}
type="password"
placeholder="Enter password"
value={password}
onChange={(e) => setPassword(e.target.value)}
/>

{message && <div style={styles.message}>{message}</div>}

<button
type="button"
style={styles.primaryButton}
onClick={handleAuth}
disabled={loading}
>
{loading
? "Please wait..."
: mode === "login"
? "Enter Platform"
: "Create Account"}
</button>

<p style={styles.note}>
{syntheticOnly ? "Use an administrator-provisioned synthetic test account only." : "Use your clinic or billing company email to access the platform."}
</p>
</div>
</section>
</main>
);
}

function Feature({ title, text }: { title: string; text: string }) {
return (
<div style={styles.featureCard}>
<strong>{title}</strong>
<p>{text}</p>
</div>
);
}

const styles: Record<string, React.CSSProperties> = {
page: {
minHeight: "100vh",
display: "grid",
gridTemplateColumns: "1fr 1fr",
background:
"radial-gradient(circle at top left,#dbeafe 0%,#eef5ff 35%,#ffffff 100%)",
fontFamily: "Inter, Arial, sans-serif",
padding: 28,
gap: 24,
},
left: {
borderRadius: 34,
padding: 42,
background: "linear-gradient(135deg,#0f172a,#1e3a8a)",
color: "white",
minHeight: "90vh",
boxShadow: "0 30px 80px rgba(15,23,42,.22)",
},
right: {
display: "grid",
placeItems: "center",
},
backLink: {
color: "#dbeafe",
textDecoration: "none",
fontWeight: 900,
},
logo: {
width: 48,
height: 48,
borderRadius: 16,
background: "linear-gradient(135deg,#60a5fa,#2563eb)",
display: "grid",
placeItems: "center",
fontWeight: 950,
marginTop: 34,
},
kicker: {
fontSize: 12,
letterSpacing: 2,
fontWeight: 950,
color: "#60a5fa",
},
heroTitle: {
fontSize: 58,
lineHeight: 1,
letterSpacing: "-0.06em",
marginTop: 60,
},
heroText: {
fontSize: 18,
lineHeight: 1.7,
color: "#dbeafe",
maxWidth: 720,
},
featureGrid: {
display: "grid",
gridTemplateColumns: "1fr 1fr",
gap: 14,
marginTop: 34,
},
featureCard: {
borderRadius: 20,
padding: 20,
background: "rgba(255,255,255,.1)",
border: "1px solid rgba(255,255,255,.15)",
},
card: {
width: "100%",
maxWidth: 560,
borderRadius: 34,
background: "rgba(255,255,255,.94)",
padding: 42,
boxShadow: "0 30px 80px rgba(15,23,42,.12)",
border: "1px solid #e5e7eb",
},
title: {
fontSize: 54,
margin: "8px 0",
letterSpacing: "-0.05em",
},
subtitle: {
color: "#64748b",
fontSize: 16,
lineHeight: 1.7,
},
tabs: {
display: "flex",
gap: 8,
marginTop: 24,
marginBottom: 24,
background: "#f1f5f9",
padding: 6,
borderRadius: 18,
width: "fit-content",
},
tab: {
border: "none",
padding: "12px 22px",
borderRadius: 14,
fontWeight: 900,
background: "transparent",
cursor: "pointer",
},
activeTab: {
border: "none",
padding: "12px 22px",
borderRadius: 14,
fontWeight: 900,
background: "white",
cursor: "pointer",
boxShadow: "0 8px 20px rgba(15,23,42,.08)",
},
label: {
display: "block",
marginTop: 18,
marginBottom: 8,
fontWeight: 900,
color: "#334155",
},
input: {
width: "100%",
padding: 16,
borderRadius: 18,
border: "1px solid #dbe4f0",
fontSize: 16,
background: "#f8fafc",
},
primaryButton: {
marginTop: 24,
width: "100%",
padding: 18,
borderRadius: 18,
border: "none",
background: "linear-gradient(135deg,#2563eb,#1d4ed8)",
color: "white",
fontWeight: 950,
fontSize: 17,
cursor: "pointer",
},
message: {
marginTop: 16,
padding: 14,
borderRadius: 16,
background: "#fef3c7",
color: "#92400e",
fontWeight: 800,
},
note: {
marginTop: 16,
color: "#94a3b8",
fontSize: 13,
textAlign: "center",
},
};