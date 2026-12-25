import Link from "next/link";
import styles from "./page.module.css";
import {isIsolatedRehearsal} from "@/lib/release-mode";

const modules = [
  { title: "Revenue cycle", description: "Organize professional claims, review coding and documentation, and track reimbursement evidence.", features: ["Claim preparation", "Payer rule review", "Payment reconciliation"], mark: "↑" },
  { title: "Clinical documentation", description: "Prepare structured encounter notes and documentation for clinician review.", features: ["Encounter notes", "Documentation checklist", "Appeal drafts"], mark: "≡" },
  { title: "Practice operations", description: "A foundation for connecting scheduling, provider workflows and virtual care.", features: ["Appointment workflow", "Provider scheduling", "Telehealth integration"], mark: "+" },
];

export default function LandingPage() {
  const rehearsal=isIsolatedRehearsal();
  const entry=rehearsal?"/login":"/demo";
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link href="/" className={styles.brand} aria-label="MAJClinic home">
            <span className={styles.mark} aria-hidden="true">M<span>+</span></span>
            <span>MAJ<span className={styles.brandLight}>Clinic</span><small>MAJ HEALTH GROUP</small></span>
          </Link>
          <div className={styles.navLinks}>
            <a href="#platform">Platform</a>
            <a href="#workflow">Workflow</a>
          </div>
          <Link href={entry} className={styles.navButton}>{rehearsal?"Sign in":"View demo"} <span aria-hidden="true">→</span></Link>
        </nav>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span/> CLINICAL OPERATIONS PLATFORM</p>
            <h1>Built for the way<br className={styles.desktopBreak}/> <em>healthcare works.</em></h1>
            <p className={styles.lead}>Bring documentation, revenue cycle and practice operations into a single, purposeful workspace.</p>
            <div className={styles.actions}>
              <Link href={entry} className={styles.primary}>{rehearsal?"Enter workspace":"Open workspace demo"} <span aria-hidden="true">→</span></Link>
              <a href="#platform" className={styles.secondary}>Explore platform</a>
            </div>
            <p className={styles.pilotNote}>Development preview · Synthetic records only. Live clinical transactions and commercial services are not available.</p>
          </div>

          <div className={styles.preview} aria-label="Illustrative claims review workspace, not live data">
            <div className={styles.previewTop}>
              <div className={styles.windowDots} aria-hidden="true"><i/><i/><i/></div>
              <span>MAJClinic workspace</span>
              <span className={styles.demoLabel}>DEMO</span>
            </div>
            <div className={styles.previewBody}>
              <aside className={styles.previewSidebar} aria-hidden="true">
                <span className={styles.miniMark}>M<span>+</span></span>
                <span>Overview</span>
                <strong>Claims</strong>
                <span>Documentation</span>
                <span>Scheduling</span>
              </aside>
              <div className={styles.previewContent}>
                <p className={styles.previewOverline}>REVENUE CYCLE</p>
                <div className={styles.previewHeading}><h2>Claim review</h2><span>Needs review</span></div>
                <p className={styles.previewMuted}>Synthetic example · CLM-DEMO-001</p>
                <div className={styles.previewFields}>
                  <div><small>Payer identity</small><strong>Unverified</strong></div>
                  <div><small>Submission state</small><strong>Draft</strong></div>
                </div>
                <div className={styles.reviewList}>
                  <h3>Readiness checklist</h3>
                  {["Exact plan and eligibility", "Clinical documentation", "Procedure and diagnosis codes", "Authorization requirements"].map((item) => <div key={item}><span className={styles.reviewDot} aria-hidden="true">○</span><span>{item}</span><small>Review</small></div>)}
                </div>
                <div className={styles.previewFoot}><span className={styles.lock} aria-hidden="true">◇</span> Professional verification required before submission.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="platform" className={styles.section}>
        <div className={styles.sectionIntro}>
          <div><p className={styles.sectionKicker}>THE PLATFORM</p><h2>One connected practice.</h2></div>
          <p>Three focused workspaces for the clinical and administrative teams behind every encounter.</p>
        </div>
        <div className={styles.moduleGrid}>
          {modules.map((module)=><article className={styles.module} key={module.title}>
            <span className={styles.moduleIcon} aria-hidden="true">{module.mark}</span>
            <h3>{module.title}</h3><p>{module.description}</p>
            <ul>{module.features.map(feature=><li key={feature}>{feature}</li>)}</ul>
          </article>)}
        </div>
      </section>

      <section id="workflow" className={styles.workflow}>
        <div><p className={styles.sectionKicker}>THE WORKFLOW</p><h2>From encounter to reconciliation.</h2><p>Designed to keep clinical judgment, verified payer evidence and professional approval at the center of the process.</p></div>
        <ol>
          {["Prepare the encounter", "Review documentation and payer evidence", "Approve the claim", "Reconcile the payer response"].map(step=><li key={step}>{step}</li>)}
        </ol>
      </section>
      <footer className={styles.footer}>
        <div><strong>MAJClinic</strong><span>MAJ Health Group</span></div>
        <p>Preview only. Do not enter real patient or insurance information.</p>
        <Link href={entry}>{rehearsal?"Sign in":"View demo"} →</Link>
      </footer>
    </main>
  );
}
