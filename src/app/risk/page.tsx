"use client";
import { takePriorAuthHandoff } from "@/lib/prior-auth-handoff";

import React, { useEffect, useState } from "react";

import { PAYER_FAMILIES as insuranceCompanies } from "@/lib/insurance-network";

const planTypes = [
  "Commercial",
  "Medicare Advantage",
  "Medicaid Managed Care",
  "Medicare",
  "Medicaid",
  "PPO",
  "HMO",
  "EPO",
  "POS",
  "Marketplace / Exchange",
  "Employer Sponsored",
  "Managed Long-Term Care",
  "Dual Eligible SNP",
  "Workers Compensation",
  "Self-Pay",
  "Other",
];

const serviceCategories = [
  "Imaging / Radiology",
  "Neurology",
  "EEG / Neurodiagnostics",
  "EMG / NCS",
  "Spine Imaging",
  "Sleep Medicine",
  "Pain Management",
  "Botox / Migraine Treatment",
  "Infusion Therapy",
  "Cardiology",
  "Orthopedics",
  "Physical Therapy",
  "Laboratory",
  "Durable Medical Equipment",
  "Surgery / Procedures",
  "Primary Care",
  "Behavioral Health",
  "Telehealth",
  "Other",
];

const cptOptionsByCategory: Record<string, string[]> = {
  "Imaging / Radiology": ["70551", "70552", "70553", "70450", "70460", "70470"],
  Neurology: ["99203", "99204", "99205", "99213", "99214", "99215"],
  "EEG / Neurodiagnostics": ["95816", "95819", "95822", "95700", "95715", "95720"],
  "EMG / NCS": ["95885", "95886", "95907", "95908", "95909", "95910", "95911", "95912", "95913"],
  "Spine Imaging": ["72141", "72142", "72156", "72148", "72149", "72158"],
  "Sleep Medicine": ["95800", "95806", "95810", "95811"],
  "Pain Management": ["62321", "62323", "64483", "64484", "64633", "64635"],
  "Botox / Migraine Treatment": ["64615", "J0585"],
  "Infusion Therapy": ["96365", "96366", "96413", "96415", "J2323", "J2350"],
  Cardiology: ["93000", "93306", "93224", "78452"],
  Orthopedics: ["99203", "99204", "99213", "99214", "20610", "73030"],
  "Physical Therapy": ["97110", "97112", "97140", "97530"],
  Laboratory: [
  "80053",
  "80061",
  "85025",
  "83036",
  "84443",
  "82533",
  "82530",
  "82607",
  "82306",
  "82728",
  "83540",
  "83550",
  "81001",
  "82043",
  "82570"
],
  "Durable Medical Equipment": ["E0114", "E0601", "L1830", "L1902"],
  "Surgery / Procedures": ["10060", "11400", "12001"],
  "Primary Care": ["99203", "99204", "99213", "99214", "99385", "99395"],
  "Behavioral Health": ["90791", "90832", "90834", "90837"],
  Telehealth: ["99421", "99422", "99423", "98000", "98001", "98002"],
  Other: ["70553"],
};

type ChecklistItem = { requirement?: string; evidenceFound?: string; recommendation?: string; sourceName?: string; sourceUrl?: string; lastVerified?: string; evidenceNeeded?: string; status?: string };
type AuditResult = {
  error?: string; submissionStatus?: string; summary?: string; riskLevel?: string; foundPolicy?: boolean;
  checklist?: ChecklistItem[]; criticalBlockers?: string[]; recommendedFixes?: string[];
  priorAuthorization?: {authorizationNumber?:string; status?:string; payerMatch?:string; cptMatch?:string; validDates?:string; unitsApproved?:string; notes?:string};
  submissionReadiness?: {score?:number; status?:string; summary?:string};
  revenueImpact?: {estimatedAllowedAmount?:number; revenueAtRisk?:number; note?:string};
  medicalNecessityPackage?: {preAuthorizationLetter?:string; providerAddendum?:string; appealMedicalNecessityLetter?:string};
  generatedClaim?: {patientInfo?:{name?:string;dob?:string;memberId?:string;mrn?:string};providerInfo?:{providerName?:string;facility?:string;npi?:string;taxId?:string};cptCodes?:string;icdCodes?:string;medicalNecessity?:string;assessment?:string;plan?:string;submissionNote?:string};
  payerName?:string;
};
const record = (x: unknown): Record<string, unknown> => x && typeof x==="object" && !Array.isArray(x) ? x as Record<string,unknown> : {};
const fields = <K extends string>(x: unknown, keys: readonly K[]): Partial<Record<K,string>> => {
  const r=record(x); const out: Partial<Record<K,string>>={};
  for(const k of keys) if(typeof r[k]==="string") out[k]=r[k] as string;
  return out;
};
const textList=(x:unknown)=>Array.isArray(x)?x.filter((v:unknown):v is string=>typeof v==="string"):[];
function readAudit(raw:unknown):AuditResult {
  const r=record(raw), ready=record(r.submissionReadiness), revenue=record(r.revenueImpact), claim=record(r.generatedClaim);
  const number=(x:unknown)=>typeof x==="number"&&Number.isFinite(x)?x:undefined;
  const checklist=Array.isArray(r.checklist)?(r.checklist as unknown[]).map(x=>{
    const item=fields(x,["requirement","evidenceFound","recommendation","sourceName","sourceUrl","lastVerified","evidenceNeeded","status"] as const);
    if(item.sourceUrl&&!item.sourceUrl.startsWith("https://")) delete item.sourceUrl;
    return item;
  }):[];
  return {...fields(r,["error","submissionStatus","summary","riskLevel","payerName"] as const),
    foundPolicy:r.foundPolicy===true,checklist,criticalBlockers:textList(r.criticalBlockers),recommendedFixes:textList(r.recommendedFixes),
    priorAuthorization:r.priorAuthorization?fields(r.priorAuthorization,["authorizationNumber","status","payerMatch","cptMatch","validDates","unitsApproved","notes"] as const):undefined,
    submissionReadiness:r.submissionReadiness?{...fields(ready,["status","summary"] as const),score:number(ready.score)}:undefined,
    revenueImpact:r.revenueImpact?{...fields(revenue,["note"] as const),estimatedAllowedAmount:number(revenue.estimatedAllowedAmount),revenueAtRisk:number(revenue.revenueAtRisk)}:undefined,
    medicalNecessityPackage:r.medicalNecessityPackage?fields(r.medicalNecessityPackage,["preAuthorizationLetter","providerAddendum","appealMedicalNecessityLetter"] as const):undefined,
    generatedClaim:r.generatedClaim?{...fields(claim,["cptCodes","icdCodes","medicalNecessity","assessment","plan","submissionNote"] as const),patientInfo:fields(claim.patientInfo,["name","dob","memberId","mrn"] as const),providerInfo:fields(claim.providerInfo,["providerName","facility","npi","taxId"] as const)}:undefined
  };
}

export default function RiskPage() {
  const [payerName, setPayerName] = useState("");
  const [planType, setPlanType] = useState("");
  const [serviceCategory, setServiceCategory] = useState("");
  const [cptCode, setCptCode] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [patientNote, setPatientNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AuditResult | null>(null);

  useEffect(() => {
    try { localStorage.removeItem("maj_prior_auth_from_scribe"); } catch {}
    const data = takePriorAuthHandoff();
    if (data) { setDiagnosis(data.diagnosis); setPatientNote(data.patientNote); }
  }, []);

  const currentCptOptions = cptOptionsByCategory[serviceCategory] || [];

  function handleServiceCategoryChange(value: string) {
    setServiceCategory(value);
    setCptCode("");
  }

  async function runAudit() {
    if (![payerName, planType, serviceCategory, cptCode, diagnosis, patientNote].every(x => x.trim())) { setResult({error: "Complete all required fields. Verify the payer and code against the actual order."}); return; }
    setLoading(true);
    setResult(null);

    try {
      const res = await fetch("/api/policy-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payerName,
          planType,
          serviceCategory,
          cptCode,
          diagnosis,
          patientNote,
        }),
      });

      const data: unknown = await res.json();
      const audit = readAudit(data);
      setResult(!res.ok ? {error: audit.error || "Audit unavailable.", submissionStatus:"BLOCKED"} : audit);
    } catch {
      setResult({ error: "Audit failed. Check backend route." });
    } finally {
      setLoading(false);
    }
  }

  const status = result?.submissionStatus || "WAITING";
  const approval = result?.submissionReadiness?.score;

  return (
    <main style={styles.page}>
      <section style={styles.sidebar}>
        <div style={styles.logo}>MAJ OS</div>
        <div style={styles.menuItem}>🏥 Prior Authorization AI</div>
        <div style={styles.menuItem}>📋 Requirements Checklist</div>
        <div style={styles.menuItem}>🧠 Documentation Audit</div>
        <div style={styles.menuItem}>🚦 Submission Gate</div>
        <div style={styles.menuItem}>💰 Revenue Protection</div>
      </section>

      <section style={styles.content}>
        <div style={styles.header}>
          <div>
            <p style={styles.kicker}>MAJ HEALTHCARE OS</p>
            <h1 style={styles.title}>Prior Authorization & Policy Compliance Engine</h1>
            <p style={styles.subtitle}>
              Select the payer, plan type, service category, CPT code, and diagnosis.
              MAJ Healthcare OS checks clinical documentation against payer-specific
              requirements before claim or authorization submission.
            </p>
          </div>

          <div style={styles.statusCard}>
            <p style={styles.smallLabel}>Submission Status</p>
            <h2 style={status === "BLOCKED" ? styles.blocked : styles.ready}>
              {status}
            </h2>
          </div>
        </div>

        <div style={styles.grid}>
          <section style={styles.card}>
            <p style={styles.sectionLabel}>STEP 1 — PAYER + SERVICE</p>
            <h2 style={styles.cardTitle}>Insurance Intelligence</h2>

            <label style={styles.label}>Insurance Company</label>
            <select
              style={styles.input}
              value={payerName}
              onChange={(e) => setPayerName(e.target.value)}
            >
              <option value="">Select…</option>
              {insuranceCompanies.map((company) => (
                <option key={company} value={company}>
                  {company}
                </option>
              ))}
            </select>

            <label style={styles.label}>Plan Type</label>
            <select
              style={styles.input}
              value={planType}
              onChange={(e) => setPlanType(e.target.value)}
            >
              <option value="">Select…</option>
              {planTypes.map((plan) => (
                <option key={plan} value={plan}>
                  {plan}
                </option>
              ))}
            </select>

            <label style={styles.label}>Service Category</label>
            <select
              style={styles.input}
              value={serviceCategory}
              onChange={(e) => handleServiceCategoryChange(e.target.value)}
            >
              <option value="">Select…</option>
              {serviceCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <label style={styles.label}>CPT Code</label>
            <select
              style={styles.input}
              value={cptCode}
              onChange={(e) => setCptCode(e.target.value)}
            >
              <option value="">Select…</option>
              {currentCptOptions.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>

            <label style={styles.label}>Diagnosis / ICD-10 Clinical Indications</label>
            <textarea
              style={styles.smallTextarea}
              placeholder="Example: R51.9 headache, R42 dizziness, G43.109 migraine with aura. Add diagnosis codes plus clinical reason for service."
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
            />

            <div style={styles.helperBox}>
              Tip: include ICD-10 codes, symptom duration, red flags, failed treatment,
              exam findings, and why this service is medically necessary.
            </div>
          </section>

          <section style={styles.card}>
            <p style={styles.sectionLabel}>STEP 2 — CLINICAL DOCUMENTATION</p>
            <h2 style={styles.cardTitle}>Patient Notes</h2>

            <textarea
              style={styles.textarea}
              placeholder="Paste HPI, exam, assessment, plan, prior authorization details, medical necessity statement, failed conservative treatment, imaging rationale, and supporting documentation here..."
              value={patientNote}
              onChange={(e) => setPatientNote(e.target.value)}
            />

            <button style={styles.primaryButton} onClick={runAudit}>
              {loading ? "Running payer-policy audit..." : "Run Policy Audit"}
            </button>
          </section>
        </div>

        <div style={styles.metricsGrid}>
          <Metric title="Documentation checklist score" value={approval == null || !result?.foundPolicy ? "—" : `${approval}%`} />
          <Metric title="Payer determination" value="Not verified" />
          <Metric title="Risk Level" value={result?.riskLevel || "—"} />
          <Metric title="Policy Source" value={result?.foundPolicy ? "Supabase" : "Not Found"} />
        </div>

        <div style={styles.warningBox}>
          <strong>Plan-Specific Warning</strong>
          <br />
          Commercial, Medicare Advantage, Medicaid, PPO, HMO, and employer plans may
          have different coverage criteria, prior authorization requirements,
          reimbursement policies, and exclusions. Always verify member-specific
          benefits before submission.
        </div>

        {result?.error && <p role="alert" style={styles.disclaimerBox}>{result.error}</p>}
        {result && !result.error && (
          <section style={styles.results}>
            <div style={styles.resultHeader}>
              <div>
                <p style={styles.sectionLabel}>STEP 3 — POLICY AUDIT</p>
                <h2 style={styles.cardTitle}>Requirement-by-Requirement Review</h2>
              </div>

              <div
                style={
                  result.submissionStatus === "BLOCKED"
                    ? styles.statusBlockedPill
                    : styles.statusReadyPill
                }
              >
                {result.submissionStatus}
              </div>
            </div>

            <p style={styles.summary}>{result.summary}</p>

            <div style={styles.checklist}>
              {(result.checklist || []).map((item, index: number) => (
                <div key={index} style={styles.checkItem}>
                  <div>
                    <strong>{item.requirement}</strong>
                    <p style={styles.evidence}>
                      Evidence: {item.evidenceFound || "Not clearly found"}
                    </p>
                    <p style={styles.evidence}>Recommendation: {item.recommendation}</p>

                    {item.sourceName && <p style={styles.evidence}>Source: {item.sourceName}</p>}

                    {item.sourceUrl && (
                      <p style={styles.evidence}>
                        URL:{" "}
                        <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                          Open Source
                        </a>
                      </p>
                    )}

                    {item.lastVerified && (
                      <p style={styles.evidence}>Last Verified: {item.lastVerified}</p>
                    )}

                    {item.evidenceNeeded && (
                      <p style={styles.evidence}>Evidence Needed: {item.evidenceNeeded}</p>
                    )}
                  </div>

                  <span
                    style={
                      item.status === "met"
                        ? styles.met
                        : item.status === "missing"
                        ? styles.missing
                        : styles.unclear
                    }
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>

            <div style={styles.twoColumns}>
              <Box title="Critical Blockers" items={result.criticalBlockers || []} />
              <Box title="Recommended Fixes" items={result.recommendedFixes || []} />
            </div>

            {result.priorAuthorization && (
              <section style={styles.priorAuthBox}>
                <p style={styles.sectionLabel}>PRIOR AUTHORIZATION VALIDATION</p>

                <div style={styles.paGrid}>
                  <Info label="PA Number" value={result.priorAuthorization.authorizationNumber || "Not found"} />
                  <Info label="Status" value={result.priorAuthorization.status || "Not confirmed"} />
                  <Info label="Payer Match" value={result.priorAuthorization.payerMatch || "Not confirmed"} />
                  <Info label="CPT Match" value={result.priorAuthorization.cptMatch || "Not confirmed"} />
                  <Info label="Valid Dates" value={result.priorAuthorization.validDates || "Not confirmed"} />
                  <Info label="Units Approved" value={result.priorAuthorization.unitsApproved || "Not confirmed"} />
                </div>

                {result.priorAuthorization.notes && (
                  <p style={styles.evidence}>
                    <strong>Notes:</strong> {result.priorAuthorization.notes}
                  </p>
                )}
              </section>
            )}

            {result.submissionReadiness && (
              <section style={styles.readinessBox}>
                <p style={styles.sectionLabel}>SUBMISSION READINESS SCORE</p>
                <h2>{result.submissionReadiness.score}/100</h2>
                <h3>{result.submissionReadiness.status}</h3>
                <p>{result.submissionReadiness.summary}</p>
              </section>
            )}

            {result.revenueImpact && (
              <section style={styles.revenueBox}>
                <p style={styles.sectionLabel}>REVENUE IMPACT</p>

                <div style={styles.paGrid}>
                  <Info label="Allowed Amount" value={`$${result.revenueImpact.estimatedAllowedAmount}`} />
                  <Info label="Revenue at Risk" value={`$${result.revenueImpact.revenueAtRisk}`} />
                  <Info label="Recoverable Revenue" value="Not established" />
                </div>

                <p style={styles.evidence}>{result.revenueImpact.note}</p>
              </section>
            )}

            {result.medicalNecessityPackage && (
              <section style={styles.letterBox}>
                <p style={styles.sectionLabel}>MEDICAL NECESSITY PACKAGE</p>

                <h3>Pre-Authorization Medical Necessity Letter</h3>
                <button
                  style={styles.copyButton}
                  onClick={() =>
                    navigator.clipboard.writeText(
                      result.medicalNecessityPackage.preAuthorizationLetter || ""
                    )
                  }
                >
                  Copy Letter
                </button>
                <pre style={styles.letterPre}>
                  {result.medicalNecessityPackage.preAuthorizationLetter}
                </pre>

                <h3>Provider Addendum</h3>
                <button
                  style={styles.copyButton}
                  onClick={() =>
                    navigator.clipboard.writeText(
                      result.medicalNecessityPackage.providerAddendum || ""
                    )
                  }
                >
                  Copy Addendum
                </button>
                <pre style={styles.letterPre}>
                  {result.medicalNecessityPackage.providerAddendum}
                </pre>

                <h3>Appeal Medical Necessity Letter</h3>
                <button
                  style={styles.copyButton}
                  onClick={() =>
                    navigator.clipboard.writeText(
                      result.medicalNecessityPackage.appealMedicalNecessityLetter || ""
                    )
                  }
                >
                  Copy Appeal Letter
                </button>
                <pre style={styles.letterPre}>
                  {result.medicalNecessityPackage.appealMedicalNecessityLetter}
                </pre>
              </section>
            )}

            {result.generatedClaim && (
              <section style={styles.claimBox}>
                <p style={styles.sectionLabel}>STEP 4 — GENERATED CLAIM</p>
                <h2 style={styles.claimTitle}>Claim Draft</h2>

                <pre style={styles.pre}>
{`PATIENT INFORMATION
Patient Name: ${result.generatedClaim.patientInfo?.name || "Not documented"}
DOB: ${result.generatedClaim.patientInfo?.dob || "Not documented"}
Member ID: ${result.generatedClaim.patientInfo?.memberId || "Not documented"}
MRN: ${result.generatedClaim.patientInfo?.mrn || "Not documented"}

PROVIDER INFORMATION
Provider Name: ${result.generatedClaim.providerInfo?.providerName || "Not documented"}
Facility: ${result.generatedClaim.providerInfo?.facility || "Not documented"}
NPI: ${result.generatedClaim.providerInfo?.npi || "Not documented"}
Tax ID: ${result.generatedClaim.providerInfo?.taxId || "Not documented"}

CLAIM DETAILS
Payer: ${result.payerName || payerName}
Plan Type: ${planType}
Service Category: ${serviceCategory}
CPT Code(s): ${result.generatedClaim.cptCodes || cptCode}
ICD-10 / Diagnosis: ${result.generatedClaim.icdCodes || diagnosis || "Not documented"}

PRIOR AUTHORIZATION
Authorization Number: ${result.priorAuthorization?.authorizationNumber || "Not documented"}
Authorization Status: ${result.priorAuthorization?.status || "Not confirmed"}
CPT Match: ${result.priorAuthorization?.cptMatch || "Not confirmed"}
Payer Match: ${result.priorAuthorization?.payerMatch || "Not confirmed"}
Valid Dates: ${result.priorAuthorization?.validDates || "Not confirmed"}
Units Approved: ${result.priorAuthorization?.unitsApproved || "Not confirmed"}

MEDICAL NECESSITY
${result.generatedClaim.medicalNecessity || "Not documented"}

ASSESSMENT
${result.generatedClaim.assessment || "Not documented"}

PLAN
${result.generatedClaim.plan || "Not documented"}

SUBMISSION NOTE
${result.generatedClaim.submissionNote || "Not documented"}

PROVIDER ATTESTATION
Unsigned draft. The provider must independently verify all documentation and sign through an authorized workflow.

Provider Signature: Not signed
Provider Name: ${result.generatedClaim.providerInfo?.providerName || "Not documented"}
NPI: ${result.generatedClaim.providerInfo?.npi || "Not documented"}
Signature date: Not signed`}
                </pre>
              </section>
            )}

            <div style={styles.disclaimerBox}>
              This is a pre-submission readiness tool, not a guarantee of payment,
              coverage, authorization, or claim approval. Final coding, billing,
              documentation, and submission decisions remain the responsibility of
              the provider, biller, or healthcare organization.
            </div>
          </section>
        )}
      </section>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.infoBox}>
      <p style={styles.smallLabel}>{label}</p>
      <h3 style={styles.infoValue}>{value}</h3>
    </div>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div style={styles.metric}>
      <p style={styles.smallLabel}>{title}</p>
      <h3 style={styles.metricValue}>{value}</h3>
    </div>
  );
}

function Box({ title, items }: { title: string; items: string[] }) {
  return (
    <div style={styles.box}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p style={styles.evidence}>None</p>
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
  page: {
    minHeight: "100vh",
    display: "grid",
    gridTemplateColumns: "280px 1fr",
    background: "#eef5ff",
    fontFamily: "Inter, Arial, sans-serif",
  },
  sidebar: {
    background: "linear-gradient(180deg,#07111f,#101d35)",
    color: "white",
    padding: 30,
  },
  logo: {
    fontSize: 30,
    fontWeight: 900,
    marginBottom: 40,
  },
  menuItem: {
    padding: "16px 0",
    fontWeight: 700,
    color: "#dbeafe",
  },
  content: {
    padding: 36,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 24,
    marginBottom: 28,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 2,
    color: "#2563eb",
    fontWeight: 900,
  },
  title: {
    fontSize: 50,
    margin: 0,
    color: "#111827",
    fontWeight: 900,
    letterSpacing: "-0.04em",
  },
  subtitle: {
    fontSize: 18,
    color: "#64748b",
    maxWidth: 850,
    lineHeight: 1.6,
  },
  statusCard: {
    minWidth: 240,
    background: "white",
    borderRadius: 26,
    padding: 24,
    boxShadow: "0 20px 50px rgba(15,23,42,.08)",
  },
  smallLabel: {
    fontSize: 12,
    textTransform: "uppercase",
    color: "#64748b",
    fontWeight: 900,
    letterSpacing: 1,
  },
  blocked: {
    color: "#dc2626",
    fontSize: 28,
  },
  ready: {
    color: "#16a34a",
    fontSize: 28,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1.2fr",
    gap: 24,
  },
  card: {
    background: "white",
    borderRadius: 30,
    padding: 28,
    boxShadow: "0 20px 50px rgba(15,23,42,.08)",
  },
  sectionLabel: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 900,
    letterSpacing: 1.5,
  },
  cardTitle: {
    fontSize: 30,
    marginTop: 6,
    color: "#111827",
  },
  claimTitle: {
    fontSize: 30,
    marginTop: 6,
    color: "white",
  },
  label: {
    display: "block",
    marginTop: 16,
    marginBottom: 8,
    color: "#334155",
    fontWeight: 800,
  },
  input: {
    width: "100%",
    padding: 15,
    borderRadius: 16,
    border: "1px solid #dbe4f0",
    fontSize: 16,
    background: "white",
  },
  smallTextarea: {
    width: "100%",
    minHeight: 120,
    padding: 15,
    borderRadius: 16,
    border: "1px solid #dbe4f0",
    fontSize: 15,
    lineHeight: 1.6,
  },
  helperBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
  },
  textarea: {
    width: "100%",
    minHeight: 420,
    padding: 18,
    borderRadius: 18,
    border: "1px solid #dbe4f0",
    fontSize: 15,
    lineHeight: 1.7,
  },
  primaryButton: {
    marginTop: 18,
    width: "100%",
    padding: 18,
    borderRadius: 18,
    border: "none",
    background: "linear-gradient(135deg,#2563eb,#1d4ed8)",
    color: "white",
    fontWeight: 900,
    fontSize: 17,
    cursor: "pointer",
  },
  metricsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4,1fr)",
    gap: 18,
    marginTop: 24,
  },
  metric: {
    background: "white",
    borderRadius: 24,
    padding: 24,
    boxShadow: "0 18px 40px rgba(15,23,42,.07)",
  },
  metricValue: {
    fontSize: 34,
    margin: 0,
    color: "#111827",
  },
  warningBox: {
    marginTop: 20,
    padding: 18,
    borderRadius: 18,
    background: "#fff7ed",
    border: "1px solid #fdba74",
    color: "#9a3412",
    fontWeight: 600,
    lineHeight: 1.7,
  },
  results: {
    marginTop: 28,
    background: "white",
    borderRadius: 32,
    padding: 30,
    boxShadow: "0 20px 50px rgba(15,23,42,.08)",
  },
  resultHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  statusBlockedPill: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "12px 18px",
    borderRadius: 999,
    fontWeight: 900,
  },
  statusReadyPill: {
    background: "#dcfce7",
    color: "#166534",
    padding: "12px 18px",
    borderRadius: 999,
    fontWeight: 900,
  },
  summary: {
    color: "#475569",
    lineHeight: 1.7,
    fontSize: 16,
  },
  checklist: {
    display: "grid",
    gap: 14,
    marginTop: 20,
  },
  checkItem: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    padding: 18,
    borderRadius: 20,
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
  },
  evidence: {
    color: "#64748b",
    lineHeight: 1.6,
  },
  met: {
    color: "#166534",
    background: "#dcfce7",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
    height: "fit-content",
  },
  missing: {
    color: "#991b1b",
    background: "#fee2e2",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
    height: "fit-content",
  },
  unclear: {
    color: "#92400e",
    background: "#fef3c7",
    padding: "8px 12px",
    borderRadius: 999,
    fontWeight: 900,
    height: "fit-content",
  },
  twoColumns: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 20,
    marginTop: 24,
  },
  box: {
    background: "#f8fafc",
    borderRadius: 22,
    padding: 22,
    border: "1px solid #e5e7eb",
  },
  boxItem: {
    color: "#334155",
    lineHeight: 1.6,
  },
  claimBox: {
    marginTop: 28,
    background: "#0f172a",
    color: "white",
    borderRadius: 24,
    padding: 24,
  },
  pre: {
    whiteSpace: "pre-wrap",
    fontSize: 14,
    lineHeight: 1.7,
    color: "#e5e7eb",
  },
  disclaimerBox: {
    marginTop: 24,
    padding: 18,
    borderRadius: 18,
    background: "#f8fafc",
    border: "1px solid #cbd5e1",
    color: "#475569",
    fontSize: 14,
    lineHeight: 1.7,
  },
  priorAuthBox: {
    marginTop: 28,
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    borderRadius: 24,
    padding: 24,
  },
  paGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 16,
    marginTop: 16,
  },
  infoBox: {
    background: "white",
    borderRadius: 18,
    padding: 18,
    border: "1px solid #d1fae5",
  },
  infoValue: {
    margin: 0,
    color: "#064e3b",
    fontSize: 18,
    fontWeight: 900,
  },
  readinessBox: {
    marginTop: 28,
    background: "#eef2ff",
    border: "1px solid #c7d2fe",
    borderRadius: 24,
    padding: 24,
  },
  revenueBox: {
    marginTop: 28,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: 24,
    padding: 24,
  },
  letterBox: {
    marginTop: 28,
    background: "white",
    borderRadius: 24,
    padding: 24,
    border: "1px solid #dbeafe",
  },
  letterPre: {
    whiteSpace: "pre-wrap",
    background: "#f8fafc",
    border: "1px solid #e5e7eb",
    borderRadius: 18,
    padding: 18,
    color: "#111827",
    fontSize: 14,
    lineHeight: 1.7,
  },
  copyButton: {
    marginBottom: 12,
    padding: "10px 16px",
    borderRadius: 12,
    border: "none",
    background: "#2563eb",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },
};