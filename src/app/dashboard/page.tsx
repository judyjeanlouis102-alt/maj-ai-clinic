"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import Link from "next/link";

const supabase = createBrowserClient(
process.env.NEXT_PUBLIC_SUPABASE_URL!,
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function DashboardPage() {
const router = useRouter();
const [loading, setLoading] = useState(true);
const [email, setEmail] = useState("");

useEffect(() => {
async function checkUser() {
const { data } = await supabase.auth.getUser();

if (!data.user) {
router.replace("/login");
return;
}

setEmail(data.user.email || "");
setLoading(false);
}

checkUser();
}, [router]);

if (loading) {
return <div style={{ padding: 40 }}>Loading dashboard...</div>;
}

return (
<main style={styles.page}>
<div style={styles.shell}>
<aside style={styles.sidebar}>
<div style={styles.logo}>M</div>

<div style={styles.brand}>MAJ HEALTHCARE OS</div>

<h2 style={styles.sideTitle}>Command Center</h2>

<NavItem href="/dashboard" label="Command Center" active />
<NavItem href="/scheduling" label="Appointment Scheduling" />
<NavItem href="/claims" label="Denied Claim Recovery" />
<NavItem href="/risk" label="Prior Authorization" />
<NavItem href="/insurance" label="Insurance Network" />
<NavItem href="/billing" label="Billing & Remittance" />
<NavItem href="/scribe" label="Clinical Documentation Assistant" />
<NavItem href="/telehealth" label="Telehealth" />
<NavItem href="/" label="Public Website" />

<div style={styles.userBox}>
Logged in as:
<br />
<strong>{email}</strong>
</div>
</aside>

<section style={styles.content}>
<div style={styles.kicker}>ENTERPRISE HEALTHCARE AUTOMATION</div>

<h1 style={styles.title}>MAJ Healthcare OS</h1>

<p style={styles.subtitle}>
A focused healthcare operating system for claim recovery, payer
risk review, prior authorization, clinical documentation, scheduling,
and reimbursement workflow optimization.
</p>

<div style={styles.actions}>
<TopButton href="/claims" label="New Claim Recovery Case" primary />
<TopButton href="/risk" label="Run Risk Scanner" />
<TopButton href="/scribe" label="Clinical Documentation" />
</div>

<div style={styles.cardGrid}>
<InfoCard
title="Medical Claim Recovery"
text="Analyze denied claims, identify missing documentation, generate corrected claim language, and prepare stronger appeal support."
/>

<InfoCard
title="Pre-Submission Risk Scanner"
text="Review claim details before submission and flag risks related to medical necessity, payer rules, prior authorization, documentation gaps, and coding issues."
/>

<InfoCard
title="AI-Assisted Denial Review"
text="Use AI to organize denial reasons, highlight weak points, summarize payer issues, and suggest recovery pathways."
/>

<InfoCard
title="Revenue Cycle Support"
text="Support billing teams with structured claim review, workflow visibility, reimbursement-focused documentation guidance, and real revenue-at-risk review."
/>

<InfoCard
title="Clinical Documentation Assistant"
text="Generate SOAP notes, visit summaries, medical necessity statements, provider addenda, and claim-ready documentation."
/>

<InfoCard
title="Appointment Scheduling"
text="Prepare future workflows for online booking, calendar sync, SMS reminders, patient intake, and provider scheduling."
/>
</div>

<section style={styles.legalSection}>
<h2 style={styles.legalTitle}>Platform Notice</h2>

<p style={styles.legalText}>
MAJ Healthcare OS is a healthcare workflow support platform. It
does not guarantee claim approval, reimbursement, payer acceptance,
denial overturn, or payment recovery. All outputs must be reviewed
by qualified billing, coding, clinical, or administrative staff
before use.
</p>

<p style={styles.contactText}>Contact: info@majhealthgroup.org</p>
</section>
</section>
</div>
</main>
);
}

function NavItem({
href,
label,
active,
}: {
href: string;
label: string;
active?: boolean;
}) {
return (
<Link
href={href}
style={{
display: "block",
textDecoration: "none",
marginBottom: 10,
padding: "14px 16px",
borderRadius: 16,
background: active ? "rgba(255,255,255,0.12)" : "transparent",
color: "#ffffff",
fontWeight: 800,
}}
>
{label}
</Link>
);
}

function TopButton({
href,
label,
primary,
}: {
href: string;
label: string;
primary?: boolean;
}) {
return (
<Link
href={href}
style={{
textDecoration: "none",
padding: "14px 22px",
borderRadius: 16,
fontWeight: 900,
fontSize: 15,
background: primary
? "linear-gradient(135deg, #2563eb, #1d4ed8)"
: "#ffffff",
color: primary ? "#ffffff" : "#111827",
border: primary ? "none" : "1px solid #e5e7eb",
boxShadow: primary ? "0 12px 30px rgba(37,99,235,0.22)" : "none",
}}
>
{label}
</Link>
);
}

function InfoCard({ title, text }: { title: string; text: string }) {
return (
<div style={styles.infoCard}>
<h3 style={styles.infoTitle}>{title}</h3>
<p style={styles.infoText}>{text}</p>
</div>
);
}

const styles: Record<string, React.CSSProperties> = {
page: {
minHeight: "100vh",
background:
"radial-gradient(circle at top left, #dbeafe 0%, #eef4ff 25%, #f8fafc 60%, #ffffff 100%)",
padding: 24,
fontFamily: "Inter, Arial, sans-serif",
},
shell: {
maxWidth: 1440,
margin: "0 auto",
display: "grid",
gridTemplateColumns: "280px 1fr",
gap: 20,
},
sidebar: {
borderRadius: 30,
background:
"linear-gradient(180deg, #081225 0%, #0f1b34 52%, #16284b 100%)",
color: "#fff",
padding: 24,
minHeight: "92vh",
},
logo: {
width: 42,
height: 42,
borderRadius: 14,
background: "linear-gradient(135deg, #60a5fa, #2563eb)",
display: "grid",
placeItems: "center",
fontWeight: 900,
marginBottom: 16,
},
brand: {
fontSize: 12,
fontWeight: 900,
letterSpacing: "0.08em",
textTransform: "uppercase",
color: "#93c5fd",
marginBottom: 8,
},
sideTitle: {
margin: 0,
fontSize: 35,
lineHeight: 1.05,
fontWeight: 900,
marginBottom: 26,
},
userBox: {
marginTop: 26,
borderTop: "1px solid rgba(255,255,255,0.08)",
paddingTop: 18,
color: "rgba(255,255,255,0.8)",
fontSize: 14,
lineHeight: 1.7,
wordBreak: "break-word",
},
content: {
borderRadius: 30,
background: "rgba(255,255,255,0.94)",
border: "1px solid #e5e7eb",
padding: 34,
minHeight: "92vh",
boxShadow: "0 24px 70px rgba(15,23,42,0.08)",
},
kicker: {
fontSize: 12,
fontWeight: 900,
letterSpacing: "0.1em",
textTransform: "uppercase",
color: "#4f46e5",
marginBottom: 10,
},
title: {
margin: 0,
fontSize: 56,
lineHeight: 1,
fontWeight: 900,
color: "#111827",
},
subtitle: {
color: "#6b7280",
fontSize: 18,
lineHeight: 1.7,
maxWidth: 960,
marginTop: 16,
},
actions: {
display: "flex",
gap: 12,
flexWrap: "wrap",
marginTop: 24,
},
cardGrid: {
display: "grid",
gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
gap: 18,
marginTop: 28,
},
infoCard: {
borderRadius: 24,
padding: 22,
background: "#ffffff",
border: "1px solid #e5e7eb",
boxShadow: "0 12px 30px rgba(15,23,42,0.04)",
},
infoTitle: {
margin: 0,
fontSize: 22,
fontWeight: 900,
color: "#111827",
},
infoText: {
marginTop: 10,
fontSize: 15,
lineHeight: 1.65,
color: "#64748b",
},
legalSection: {
marginTop: 30,
borderRadius: 24,
padding: 26,
background: "#f8fafc",
border: "1px solid #e5e7eb",
},
legalTitle: {
margin: 0,
fontSize: 28,
fontWeight: 900,
color: "#111827",
},
legalText: {
marginTop: 12,
fontSize: 13.5,
lineHeight: 1.7,
color: "#475569",
},
contactText: {
marginTop: 14,
fontSize: 14,
lineHeight: 1.7,
fontWeight: 900,
color: "#1e293b",
},
};