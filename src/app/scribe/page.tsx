"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

type ScribeResult = {
  summary?: string;
  soapNote?: {
    subjective?: string;
    objective?: string;
    assessment?: string;
    plan?: string;
  };
  medicalNecessityStatement?: string;
  providerAddendum?: string;
  priorAuthSupport?: string;
  claimReadinessNotes?: string;
  patientFriendlySummary?: string;
  missingDocumentation?: string[];
  icd10Suggestions?: Array<{ code?: string; description?: string; reason?: string }>;
  cptSuggestions?: Array<{ code?: string; description?: string; reason?: string }>;
};

export default function ScribePage() {
  const [specialty, setSpecialty] = useState("Neurology");
  const [visitType, setVisitType] = useState("Office Visit");
  const [visitDetails, setVisitDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<ScribeResult | null>(null);
  const [message, setMessage] = useState("");
  const router = useRouter();

  const sampleNote =
    "31-year-old patient presents with headaches for 6 months, worsening recently, associated with dizziness and visual aura. Failed Tylenol and NSAIDs with minimal improvement. Neuro exam grossly normal today. Provider wants MRI brain with and without contrast to evaluate worsening headaches and rule out structural lesion.";

  function sendToPriorAuth() {
    if (!result) {
      setMessage("Generate a clinical note first.");
      return;
    }

    const priorAuthText = `
CLINICAL SUMMARY:
${result.summary || "Not documented."}

SOAP NOTE:
SUBJECTIVE:
${result.soapNote?.subjective || "Not documented."}

OBJECTIVE:
${result.soapNote?.objective || "Not documented."}

ASSESSMENT:
${result.soapNote?.assessment || "Not documented."}

PLAN:
${result.soapNote?.plan || "Not documented."}

MEDICAL NECESSITY STATEMENT:
${result.medicalNecessityStatement || "Not documented."}

PROVIDER ADDENDUM:
${result.providerAddendum || "Not documented."}

PRIOR AUTHORIZATION SUPPORT:
${result.priorAuthSupport || "Not documented."}

CLAIM READINESS NOTES:
${result.claimReadinessNotes || "Not documented."}
`;

    localStorage.setItem(
      "maj_prior_auth_from_scribe",
      JSON.stringify({
        payerName: "Aetna",
        planType: "Commercial",
        serviceCategory: "Imaging / Radiology",
        cptCode: "70553",
        diagnosis:
          result.icd10Suggestions
            ?.map((x) => `${x.code || ""} ${x.description || ""}`.trim())
            .join(", ") || "",
        patientNote: priorAuthText,
      })
    );

    router.push("/risk");
  }

  function startDictation() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage("Voice dictation is not supported in this browser. Use Chrome or Edge.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    setListening(true);
    setMessage("Listening... Speak now.");

    recognition.onresult = (event: any) => {
      let transcript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }

      setVisitDetails((prev) => `${prev} ${transcript}`.trim());
    };

    recognition.onerror = () => {
      setMessage("Voice dictation stopped or failed.");
      setListening(false);
    };

    recognition.onend = () => {
      setListening(false);
      setMessage("Dictation stopped.");
    };

    recognition.start();
  }

  async function generateNote() {
    setLoading(true);
    setMessage("");
    setResult(null);

    try {
      const res = await fetch("/api/scribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specialty, visitType, visitDetails }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.error || "Generation failed.");
        return;
      }

      setResult(data);
    } catch {
      setMessage("Clinical documentation generation failed.");
    } finally {
      setLoading(false);
    }
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text || "");
    setMessage("Copied.");
  }

  const soapText = result
    ? `SUBJECTIVE\n${result.soapNote?.subjective || "Not documented."}\n\nOBJECTIVE\n${
        result.soapNote?.objective || "Not documented."
      }\n\nASSESSMENT\n${result.soapNote?.assessment || "Not documented."}\n\nPLAN\n${
        result.soapNote?.plan || "Not documented."
      }`
    : "";

  return (
    <main style={styles.page}>
      <aside style={styles.sidebar}>
        <div style={styles.logo}>M</div>
        <div style={styles.brand}>MAJ HEALTHCARE OS</div>
        <h2 style={styles.sideTitle}>Command Center</h2>

        <Nav href="/dashboard" label="Command Center" />
        <Nav href="/scheduling" label="Appointment Scheduling" />
        <Nav href="/claims" label="Denied Claim Recovery" />
        <Nav href="/risk" label="Prior Authorization" />
        <Nav href="/scribe" label="Clinical Documentation Assistant" active />
        <Nav href="/telehealth" label="Telehealth" />
      </aside>

      <section style={styles.content}>
        <div style={styles.header}>
          <div>
            <p style={styles.kicker}>CLINICAL DOCUMENTATION ASSISTANT</p>
            <h1 style={styles.title}>AI Scribe & Medical Documentation</h1>
            <p style={styles.subtitle}>
              Dictate or paste visit details, then generate SOAP notes, medical
              necessity statements, provider addenda, coding suggestions, and
              prior authorization support.
            </p>
          </div>

          <div style={styles.statusCard}>
            <p style={styles.smallLabel}>Voice Dictation</p>
            <h3 style={listening ? styles.statusRecording : styles.statusReady}>
              {listening ? "Listening" : "Ready"}
            </h3>
          </div>
        </div>

        <div style={styles.grid}>
          <section style={styles.card}>
            <p style={styles.sectionLabel}>STEP 1 — VISIT CONTEXT</p>
            <h2 style={styles.cardTitle}>Visit Information</h2>

            <label style={styles.label}>Specialty</label>
            <select style={styles.input} value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
              <option>Neurology</option>
              <option>Primary Care</option>
              <option>Cardiology</option>
              <option>Orthopedics</option>
              <option>Pain Management</option>
              <option>Psychiatry</option>
              <option>Sleep Medicine</option>
              <option>Physical Therapy</option>
              <option>General Medicine</option>
            </select>

            <label style={styles.label}>Visit Type</label>
            <select style={styles.input} value={visitType} onChange={(e) => setVisitType(e.target.value)}>
              <option>Office Visit</option>
              <option>Telehealth Visit</option>
              <option>New Patient Visit</option>
              <option>Follow-Up Visit</option>
              <option>Prior Authorization Visit</option>
              <option>Post-Hospital Follow-Up</option>
              <option>Procedure Visit</option>
            </select>

            <label style={styles.label}>Visit Details / Raw Notes</label>
            <textarea
              style={styles.textarea}
              placeholder="Speak or paste visit details here..."
              value={visitDetails}
              onChange={(e) => setVisitDetails(e.target.value)}
            />

            <div style={styles.buttonRow}>
              <button type="button" style={styles.secondaryButton} onClick={() => setVisitDetails(sampleNote)}>
                Use Sample Note
              </button>

              <button type="button" style={listening ? styles.recordingButton : styles.secondaryButton} onClick={startDictation}>
                {listening ? "Listening..." : "Start Voice Dictation"}
              </button>

              <button type="button" style={styles.primaryButton} onClick={generateNote} disabled={loading}>
                {loading ? "Generating..." : "Generate Clinical Note"}
              </button>
            </div>

            {message && <div style={styles.message}>{message}</div>}
          </section>

          <section style={styles.cardDark}>
            <p style={styles.sectionLabelBlue}>OUTPUT PACKAGE</p>
            <h2 style={styles.cardTitleWhite}>Documentation Generated</h2>

            {!result ? (
              <div style={styles.emptyBox}>
                <h3>Ready to generate</h3>
                <p>
                  Use voice dictation, paste a visit note, or click “Use Sample
                  Note,” then generate the full clinical documentation package.
                </p>
              </div>
            ) : (
              <>
                <OutputBlock title="Clinical Summary" text={result.summary || "Not generated."} onCopy={copyText} />
                <OutputBlock title="SOAP Note" text={soapText} onCopy={copyText} />
                <OutputBlock title="Medical Necessity Statement" text={result.medicalNecessityStatement || "Not generated."} onCopy={copyText} />
                <OutputBlock title="Provider Addendum" text={result.providerAddendum || "Not generated."} onCopy={copyText} />
              </>
            )}
          </section>
        </div>

        {result && (
          <section style={styles.results}>
            <div style={styles.resultHeader}>
              <div>
                <p style={styles.sectionLabel}>STEP 2 — BILLING SUPPORT</p>
                <h2 style={styles.cardTitle}>Coding & Claim Readiness</h2>
              </div>

              <div style={styles.actionRow}>
                <button type="button" style={styles.copyButton} onClick={() => copyText(JSON.stringify(result, null, 2))}>
                  Copy Full Package
                </button>

                <button type="button" style={styles.sendButton} onClick={sendToPriorAuth}>
                  Send to Prior Authorization
                </button>
              </div>
            </div>

            <div style={styles.twoColumns}>
              <Box
                title="ICD-10 Suggestions"
                items={(result.icd10Suggestions || []).map(
                  (x) => `${x.code || "Code"} — ${x.description || "Description"}: ${x.reason || "Reason not documented."}`
                )}
              />

              <Box
                title="CPT Suggestions"
                items={(result.cptSuggestions || []).map(
                  (x) => `${x.code || "Code"} — ${x.description || "Description"}: ${x.reason || "Reason not documented."}`
                )}
              />
            </div>

            <div style={styles.twoColumns}>
              <Box title="Missing Documentation" items={result.missingDocumentation || []} />

              <Box
                title="Prior Auth / Claim Support"
                items={[
                  result.priorAuthSupport || "No prior authorization support generated.",
                  result.claimReadinessNotes || "No claim readiness notes generated.",
                ]}
              />
            </div>

            <section style={styles.patientBox}>
              <h3>Patient-Friendly Summary</h3>
              <p>{result.patientFriendlySummary || "Not generated."}</p>
            </section>

            <div style={styles.disclaimerBox}>
              This tool supports documentation drafting only. Final clinical
              documentation, coding, billing, diagnosis selection, medical
              necessity, and submission decisions remain the responsibility of
              the licensed provider and healthcare organization.
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

function Nav({ href, label, active }: { href: string; label: string; active?: boolean }) {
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
        color: "white",
        fontWeight: 800,
      }}
    >
      {label}
    </Link>
  );
}

function OutputBlock({ title, text, onCopy }: { title: string; text: string; onCopy: (text: string) => void }) {
  return (
    <div style={styles.outputBlock}>
      <div style={styles.outputHeader}>
        <h3>{title}</h3>
        <button type="button" style={styles.smallCopyButton} onClick={() => onCopy(text)}>
          Copy
        </button>
      </div>
      <pre style={styles.outputPre}>{text || "Not generated."}</pre>
    </div>
  );
}

function Box({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={styles.box}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p style={styles.gray}>None</p>
      ) : (
        items.map((item, i) => (
          <p key={i} style={styles.boxItem}>
            • {item}
          </p>
        ))
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", display: "grid", gridTemplateColumns: "280px 1fr", background: "#eef5ff", fontFamily: "Inter, Arial, sans-serif" },
  sidebar: { background: "linear-gradient(180deg,#07111f,#101d35)", color: "white", padding: 30 },
  logo: { width: 42, height: 42, borderRadius: 14, background: "linear-gradient(135deg,#60a5fa,#2563eb)", display: "grid", placeItems: "center", fontWeight: 900, marginBottom: 16 },
  brand: { fontSize: 12, fontWeight: 900, letterSpacing: "0.08em", color: "#93c5fd", marginBottom: 8 },
  sideTitle: { fontSize: 34, lineHeight: 1.05, marginBottom: 28 },
  content: { padding: 36 },
  header: { display: "flex", justifyContent: "space-between", gap: 24, alignItems: "flex-start" },
  kicker: { fontSize: 12, letterSpacing: 2, color: "#2563eb", fontWeight: 900 },
  title: { fontSize: 54, margin: 0, color: "#111827", fontWeight: 900, letterSpacing: "-0.05em" },
  subtitle: { fontSize: 18, color: "#64748b", maxWidth: 1000, lineHeight: 1.7 },
  statusCard: { minWidth: 210, background: "white", borderRadius: 24, padding: 22, boxShadow: "0 20px 50px rgba(15,23,42,.08)" },
  smallLabel: { fontSize: 12, textTransform: "uppercase", color: "#64748b", fontWeight: 900, letterSpacing: 1, margin: 0 },
  statusReady: { color: "#16a34a", fontSize: 28, margin: "8px 0 0" },
  statusRecording: { color: "#dc2626", fontSize: 28, margin: "8px 0 0" },
  grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 28 },
  card: { background: "white", borderRadius: 30, padding: 28, boxShadow: "0 20px 50px rgba(15,23,42,.08)" },
  cardDark: { background: "linear-gradient(180deg,#0f172a,#111827)", color: "white", borderRadius: 30, padding: 28, boxShadow: "0 20px 50px rgba(15,23,42,.16)" },
  sectionLabel: { color: "#2563eb", fontSize: 12, fontWeight: 900, letterSpacing: 1.5 },
  sectionLabelBlue: { color: "#93c5fd", fontSize: 12, fontWeight: 900, letterSpacing: 1.5 },
  cardTitle: { fontSize: 30, marginTop: 6, color: "#111827" },
  cardTitleWhite: { fontSize: 30, marginTop: 6, color: "white" },
  label: { display: "block", marginTop: 16, marginBottom: 8, color: "#334155", fontWeight: 800 },
  input: { width: "100%", padding: 15, borderRadius: 16, border: "1px solid #dbe4f0", fontSize: 16, background: "white" },
  textarea: { width: "100%", minHeight: 260, padding: 18, borderRadius: 18, border: "1px solid #dbe4f0", fontSize: 15, lineHeight: 1.7 },
  buttonRow: { display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" },
  primaryButton: { flex: 1, minWidth: 220, padding: 18, borderRadius: 18, border: "none", background: "linear-gradient(135deg,#2563eb,#1d4ed8)", color: "white", fontWeight: 900, fontSize: 16, cursor: "pointer" },
  secondaryButton: { padding: "18px 20px", borderRadius: 18, border: "1px solid #dbe4f0", background: "white", color: "#111827", fontWeight: 900, cursor: "pointer" },
  recordingButton: { padding: "18px 20px", borderRadius: 18, border: "none", background: "#dc2626", color: "white", fontWeight: 900, cursor: "pointer" },
  message: { marginTop: 20, padding: 16, borderRadius: 18, background: "#fef3c7", color: "#92400e", fontWeight: 800 },
  emptyBox: { marginTop: 24, background: "rgba(255,255,255,0.08)", borderRadius: 24, padding: 24, color: "#cbd5e1", lineHeight: 1.7 },
  outputBlock: { marginTop: 18, background: "rgba(255,255,255,0.08)", borderRadius: 20, padding: 18, border: "1px solid rgba(255,255,255,0.1)" },
  outputHeader: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  smallCopyButton: { padding: "8px 12px", borderRadius: 10, border: "none", background: "#2563eb", color: "white", fontWeight: 900, cursor: "pointer" },
  outputPre: { whiteSpace: "pre-wrap", color: "#e5e7eb", lineHeight: 1.7, fontSize: 14 },
  results: { marginTop: 28, background: "white", borderRadius: 32, padding: 30, boxShadow: "0 20px 50px rgba(15,23,42,.08)" },
  resultHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 18 },
  actionRow: { display: "flex", gap: 12, flexWrap: "wrap" },
  copyButton: { padding: "12px 16px", borderRadius: 14, border: "none", background: "#111827", color: "white", fontWeight: 900, cursor: "pointer" },
  sendButton: { padding: "12px 16px", borderRadius: 14, border: "none", background: "linear-gradient(135deg,#16a34a,#15803d)", color: "white", fontWeight: 900, cursor: "pointer" },
  twoColumns: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 24 },
  box: { background: "#f8fafc", borderRadius: 22, padding: 22, border: "1px solid #e5e7eb" },
  boxItem: { color: "#334155", lineHeight: 1.6 },
  gray: { color: "#64748b" },
  patientBox: { marginTop: 24, padding: 22, borderRadius: 22, background: "#eff6ff", border: "1px solid #bfdbfe", color: "#1e3a8a" },
  disclaimerBox: { marginTop: 24, padding: 18, borderRadius: 18, background: "#f8fafc", border: "1px solid #cbd5e1", color: "#475569", fontSize: 14, lineHeight: 1.7 },
};