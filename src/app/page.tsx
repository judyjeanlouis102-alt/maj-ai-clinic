"use client";

import Link from "next/link";
import { useState } from "react";

export default function LandingPage() {
const [demoNote, setDemoNote] = useState(
"Aetna Commercial patient scheduled for MRI Brain w/wo contrast CPT 70553. Symptoms include worsening headaches, dizziness, visual aura, and failed conservative treatment. Prior authorization documentation is available."
);

return (
<main style={styles.page}>
<nav style={styles.nav}>
<div style={styles.brand}>
<div style={styles.logo}>M</div>
<div>
<strong>MAJ Healthcare OS</strong>
<p style={styles.brandSub}>AI Operating System for Modern Healthcare</p>
</div>
</div>

<div style={styles.navLinks}>
<Link href="/risk" style={styles.navLink}>Live Demo</Link>
<Link href="/login" style={styles.navLink}>Login</Link>
<Link href="/risk" style={styles.navButton}>Try Demo</Link>
</div>
</nav>

<section style={styles.hero}>
<div>
<p style={styles.kicker}>AI HEALTHCARE OPERATING SYSTEM</p>
<h1 style={styles.title}>
One AI workspace for scheduling, claims, and clinical documentation.
</h1>

<p style={styles.subtitle}>
MAJ Healthcare OS helps clinics streamline online booking, appointment
reminders, payer-policy audits, denial recovery, prior authorization,
SOAP notes, medical necessity letters, and claim-ready documentation.
</p>

<div style={styles.actions}>
<Link href="/risk" style={styles.primaryButton}>Try Live Demo</Link>
<Link href="/login" style={styles.secondaryButton}>Enter Platform</Link>
</div>

<div style={styles.trustBar}>
<span>✓ Scheduling</span>
<span>✓ Claims Intelligence</span>
<span>✓ Prior Authorization</span>
<span>✓ Clinical Notes</span>
</div>
</div>

<div style={styles.demoCard}>
<p style={styles.sectionLabel}>LIVE AI WORKFLOW PREVIEW</p>
<h2 style={styles.demoTitle}>Paste a note. Detect risk. Generate documentation.</h2>

<textarea
style={styles.textarea}
value={demoNote}
onChange={(e) => setDemoNote(e.target.value)}
/>

<Link href="/risk" style={styles.demoButton}>Run Risk Scanner Demo</Link>

<div style={styles.demoMetrics}>
<MiniMetric label="Module" value="Claims AI" />
<MiniMetric label="Payer" value="Aetna" />
<MiniMetric label="Output" value="Audit + Letters" />
</div>
</div>
</section>

<section style={styles.modules}>
<Module
title="Appointment Scheduling"
text="Online booking, calendar sync, appointment workflows, SMS reminders, and patient intake."
items={["Online booking", "Calendar sync", "SMS reminders", "Patient intake"]}
/>

<Module
title="Claims Intelligence"
text="Denial recovery, prior authorization validation, payer-policy audits, and revenue-at-risk review."
items={["Denial recovery", "Prior authorization", "Payer audits", "Revenue risk"]}
featured
/>

<Module
title="Clinical Documentation Assistant"
text="Visit summaries, SOAP notes, chart support, clinical notes, and medical necessity statements."
items={["SOAP notes", "Visit summaries", "Chart support", "Medical necessity"]}
/>
</section>

<section style={styles.featureGrid}>
<Feature title="Payer Policy Audit" text="Compare clinical notes against payer-specific rules stored in Supabase." />
<Feature title="Medical Necessity Letters" text="Generate pre-authorization and appeal-ready medical necessity letters." />
<Feature title="Provider Addenda" text="Create provider-ready documentation suggestions for review and signature." />
<Feature title="Submission Readiness Score" text="Show if documentation is ready, needs review, or should be blocked." />
<Feature title="Revenue Impact" text="Use real fee schedule data instead of fake AI-generated reimbursement numbers." />
<Feature title="Appointment Automation" text="Support future booking, reminders, calendar sync, and patient workflows." />
</section>

<section style={styles.valueSection}>
<p style={styles.kicker}>BUILT FOR CLINICS AND BILLING TEAMS</p>
<h2 style={styles.sectionTitle}>
From patient appointment to clean claim submission.
</h2>

<div style={styles.workflow}>
<Step number="1" title="Schedule Visit" />
<Step number="2" title="Generate Clinical Note" />
<Step number="3" title="Check Payer Rules" />
<Step number="4" title="Validate Prior Auth" />
<Step number="5" title="Submit Cleaner Claim" />
</div>
</section>

<section style={styles.pricingSection}>
<p style={styles.kicker}>PILOT PLANS</p>
<h2 style={styles.sectionTitle}>Start focused. Expand gradually.</h2>

<div style={styles.pricingGrid}>
<Plan
name="Starter"
price="$299/mo"
features={["Risk scanner", "500 audits/month", "Claim draft", "Basic support"]}
/>
<Plan
name="Professional"
price="$999/mo"
featured
features={[
"Unlimited audits",
"Medical necessity package",
"Prior authorization validation",
"Revenue impact",
"Provider addenda",
]}
/>
<Plan
name="Enterprise"
price="Custom"
features={[
"Scheduling module",
"Claims module",
"Clinical documentation module",
"Multi-clinic access",
"Custom payer rules",
]}
/>
</div>
</section>

<section style={styles.finalCta}>
<p style={styles.kicker}>MAJ HEALTHCARE OS</p>
<h2>Automate the work between the visit and the claim.</h2>
<p>
Start with Aetna neurology MRI claim intelligence, then expand into scheduling,
documentation, prior authorization, and full clinic workflow automation.
</p>
<Link href="/risk" style={styles.primaryButton}>Try the Demo</Link>
</section>
</main>
);
}

function Module({
title,
text,
items,
featured,
}: {
title: string;
text: string;
items: string[];
featured?: boolean;
}) {
return (
<div style={featured ? styles.moduleFeatured : styles.module}>
<h3>{title}</h3>
<p>{text}</p>
<div style={styles.moduleItems}>
{items.map((item) => (
<span key={item}>✓ {item}</span>
))}
</div>
</div>
);
}

function Feature({ title, text }: { title: string; text: string }) {
return (
<div style={styles.featureCard}>
<h3>{title}</h3>
<p>{text}</p>
</div>
);
}

function MiniMetric({ label, value }: { label: string; value: string }) {
return (
<div style={styles.miniMetric}>
<p>{label}</p>
<strong>{value}</strong>
</div>
);
}

function Step({ number, title }: { number: string; title: string }) {
return (
<div style={styles.step}>
<span>{number}</span>
<strong>{title}</strong>
</div>
);
}

function Plan({
name,
price,
features,
featured,
}: {
name: string;
price: string;
features: string[];
featured?: boolean;
}) {
return (
<div style={featured ? styles.planFeatured : styles.plan}>
<h3>{name}</h3>
<h2>{price}</h2>
{features.map((f) => (
<p key={f}>✓ {f}</p>
))}
<Link href="/login" style={featured ? styles.primaryButton : styles.secondaryButton}>
Start Pilot
</Link>
</div>
);
}

const styles: Record<string, React.CSSProperties> = {
page: {
minHeight: "100vh",
background:
"radial-gradient(circle at top left,#dbeafe 0%,#eef5ff 26%,#f8fafc 62%,#ffffff 100%)",
fontFamily: "Inter, Arial, sans-serif",
color: "#0f172a",
},
nav: {
maxWidth: 1320,
margin: "0 auto",
padding: "26px 30px",
display: "flex",
justifyContent: "space-between",
alignItems: "center",
},
brand: {
display: "flex",
gap: 14,
alignItems: "center",
},
logo: {
width: 46,
height: 46,
borderRadius: 16,
background: "linear-gradient(135deg,#0f172a,#2563eb)",
color: "white",
display: "grid",
placeItems: "center",
fontWeight: 950,
boxShadow: "0 18px 40px rgba(37,99,235,.25)",
},
brandSub: {
margin: 0,
fontSize: 12,
color: "#64748b",
},
navLinks: {
display: "flex",
gap: 16,
alignItems: "center",
},
navLink: {
textDecoration: "none",
color: "#334155",
fontWeight: 900,
},
navButton: {
textDecoration: "none",
padding: "12px 18px",
borderRadius: 999,
background: "#0f172a",
color: "white",
fontWeight: 900,
},
hero: {
maxWidth: 1320,
margin: "0 auto",
padding: "70px 30px 50px",
display: "grid",
gridTemplateColumns: "1.1fr .9fr",
gap: 42,
alignItems: "center",
},
kicker: {
color: "#2563eb",
fontSize: 12,
fontWeight: 950,
letterSpacing: 2,
textTransform: "uppercase",
},
title: {
fontSize: 76,
lineHeight: 0.96,
margin: "12px 0",
letterSpacing: "-0.07em",
fontWeight: 950,
},
subtitle: {
fontSize: 20,
lineHeight: 1.7,
color: "#64748b",
maxWidth: 780,
},
actions: {
display: "flex",
gap: 14,
marginTop: 28,
flexWrap: "wrap",
},
primaryButton: {
display: "inline-block",
textDecoration: "none",
background: "linear-gradient(135deg,#2563eb,#1d4ed8)",
color: "white",
padding: "15px 24px",
borderRadius: 16,
fontWeight: 950,
boxShadow: "0 18px 40px rgba(37,99,235,.28)",
},
secondaryButton: {
display: "inline-block",
textDecoration: "none",
background: "rgba(255,255,255,.9)",
color: "#111827",
padding: "15px 24px",
borderRadius: 16,
fontWeight: 950,
border: "1px solid #e5e7eb",
},
trustBar: {
marginTop: 32,
display: "flex",
gap: 18,
flexWrap: "wrap",
color: "#334155",
fontWeight: 900,
},
demoCard: {
background: "rgba(255,255,255,.92)",
borderRadius: 34,
padding: 30,
boxShadow: "0 36px 90px rgba(15,23,42,.14)",
border: "1px solid rgba(255,255,255,.75)",
backdropFilter: "blur(16px)",
},
sectionLabel: {
color: "#2563eb",
fontSize: 12,
fontWeight: 950,
letterSpacing: 1.5,
textTransform: "uppercase",
},
demoTitle: {
fontSize: 34,
marginTop: 8,
letterSpacing: "-0.04em",
},
textarea: {
width: "100%",
minHeight: 190,
padding: 18,
borderRadius: 20,
border: "1px solid #dbe4f0",
fontSize: 15,
lineHeight: 1.65,
background: "#f8fafc",
},
demoButton: {
marginTop: 16,
display: "block",
textAlign: "center",
textDecoration: "none",
background: "linear-gradient(135deg,#2563eb,#0f172a)",
color: "white",
padding: 16,
borderRadius: 18,
fontWeight: 950,
},
demoMetrics: {
marginTop: 18,
display: "grid",
gridTemplateColumns: "repeat(3,1fr)",
gap: 12,
},
miniMetric: {
background: "#f8fafc",
borderRadius: 18,
padding: 14,
border: "1px solid #e5e7eb",
},
modules: {
maxWidth: 1320,
margin: "0 auto",
padding: "30px",
display: "grid",
gridTemplateColumns: "repeat(3,1fr)",
gap: 20,
},
module: {
background: "white",
borderRadius: 30,
padding: 28,
border: "1px solid #e5e7eb",
boxShadow: "0 18px 45px rgba(15,23,42,.06)",
},
moduleFeatured: {
background: "linear-gradient(135deg,#0f172a,#1e3a8a)",
color: "white",
borderRadius: 30,
padding: 28,
border: "1px solid #1e293b",
boxShadow: "0 30px 80px rgba(15,23,42,.28)",
},
moduleItems: {
marginTop: 18,
display: "grid",
gap: 10,
fontWeight: 900,
},
featureGrid: {
maxWidth: 1320,
margin: "0 auto",
padding: "30px",
display: "grid",
gridTemplateColumns: "repeat(3,1fr)",
gap: 18,
},
featureCard: {
background: "rgba(255,255,255,.92)",
borderRadius: 26,
padding: 24,
border: "1px solid #e5e7eb",
boxShadow: "0 14px 34px rgba(15,23,42,.05)",
},
valueSection: {
maxWidth: 1320,
margin: "0 auto",
padding: "75px 30px",
},
sectionTitle: {
fontSize: 50,
margin: "8px 0 24px",
letterSpacing: "-0.05em",
},
workflow: {
display: "grid",
gridTemplateColumns: "repeat(5,1fr)",
gap: 14,
},
step: {
background: "#0f172a",
color: "white",
borderRadius: 22,
padding: 22,
},
pricingSection: {
maxWidth: 1320,
margin: "0 auto",
padding: "40px 30px 80px",
},
pricingGrid: {
display: "grid",
gridTemplateColumns: "repeat(3,1fr)",
gap: 20,
},
plan: {
background: "white",
borderRadius: 30,
padding: 28,
border: "1px solid #e5e7eb",
boxShadow: "0 18px 45px rgba(15,23,42,.06)",
},
planFeatured: {
background: "#0f172a",
color: "white",
borderRadius: 30,
padding: 28,
border: "1px solid #1e293b",
boxShadow: "0 30px 80px rgba(15,23,42,.28)",
},
finalCta: {
margin: "0 auto 60px",
maxWidth: 1220,
padding: 56,
borderRadius: 36,
background: "linear-gradient(135deg,#dbeafe,#ffffff)",
textAlign: "center",
border: "1px solid #e5e7eb",
},
};