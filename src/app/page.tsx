import Link from "next/link";
import styles from "./page.module.css";
import { isIsolatedRehearsal } from "@/lib/release-mode";

const modules = [
  {title:"Clinical Scribe", copy:"Organize encounter statements into unsigned SOAP drafts and review missing documentation before clinical approval.", items:["Structured SOAP notes","Documentation review"], icon:"doc", key:"scribe"},
  {title:"Revenue cycle", copy:"Review professional claims, identify potential denials and prepare evidence for professional approval.", items:["Claim review & payer rules","Reimbursement & appeals"], icon:"claim", key:"claims"},
  {title:"Practice operations", copy:"Coordinate the work behind every visit, from appointment schedules to patient-facing care workflows.", items:["Appointment workflow","Telehealth workspace"], icon:"calendar", key:"schedule"},
];

export default function LandingPage() {
  const rehearsal = isIsolatedRehearsal();
  const entry = rehearsal ? "/login" : "/workspace";
  return <main className={styles.page}>
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.brand} aria-label="MAJClinic home"><span className={styles.brandMark} aria-hidden="true">M<span>+</span></span><span>MAJ<span className={styles.brandLight}>Clinic</span><small>MAJ HEALTH GROUP</small></span></Link>
        <div className={styles.navLinks}><a href="#platform">Platform</a><Link href={rehearsal?entry:"/workspace?view=scribe"}>Scribe</Link><Link href={rehearsal?entry:"/workspace?view=telehealth"}>Telehealth</Link><a href="#workflow">Workflow</a><a href="#availability">Availability</a></div>
        <Link href={entry} className={styles.navButton}>{rehearsal?"Staff sign in":"Open workspace"} <span aria-hidden="true">↗</span></Link>
      </nav>
    </header>
    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>CLINICAL OPERATIONS & REVENUE CYCLE</p>
          <h1>Medicine first.<br/><em>Operations,<br className={styles.desktopBreak}/> in sync.</em></h1>
          <p className={styles.lead}>A unified workspace for clinical documentation, practice operations and the financial lifecycle of care.</p>
          <div className={styles.actions}><Link href={entry} className={styles.primary}>{rehearsal?"Enter workspace":"Explore workspace"} <span aria-hidden="true">→</span></Link><Link href={rehearsal?entry:"/workspace?view=scribe"} className={styles.secondary}>Open Scribe</Link><Link href={rehearsal?entry:"/workspace?view=telehealth"} className={styles.secondary}>Open Telehealth</Link></div>
          <p className={styles.heroNotice}>Workspace access is available with sample records. Live clinical and insurance connections remain pending.</p>
        </div>
        <div className={styles.product} aria-label="Illustration of the sample-record workspace">
          <div className={styles.productBar}><div className={styles.windowDots} aria-hidden="true"><i/><i/><i/></div><span>MAJClinic Workspace</span><span className={styles.productCaption}>Sample records</span></div>
          <div className={styles.productShell}>
            <aside className={styles.productNav} aria-hidden="true">
              <span className={styles.productLogo}>M<span>+</span></span>
              <span className={styles.productNavHeading}>WORKSPACE</span>
              <strong>◈ &nbsp; Overview</strong><span>✎ &nbsp; Scribe</span><span>▤ &nbsp; Claims</span><span>▦ &nbsp; Schedule</span><span>▣ &nbsp; Telehealth</span><span>≡ &nbsp; Documentation</span><span>↗ &nbsp; Payments</span>
              <div className={styles.productNavBottom}><span className={styles.avatar}>MC</span><div>Practice team<small>Workspace</small></div></div>
            </aside>
            <div className={styles.productMain}>
              <div className={styles.productTop}><div><div className={styles.productOverline}>PRACTICE OVERVIEW</div><h2>Operations dashboard</h2></div><span className={styles.miniDate}>Dec 25, 2026</span></div>
              <div className={styles.previewMetrics}>
                {[["Claims to review","6","Work queue"],["Appointments","4","Sample schedule"],["Reimbursement","$17","Variance example"]].map(([label,value,sub])=><div key={label}><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>)}
              </div>
              <div className={styles.previewPanel}><div className={styles.previewPanelTitle}><strong>Claims work queue</strong><span>Review required</span></div>
                <div className={styles.previewTableHead}><span>Claim</span><span>Service</span><span>Status</span></div>
                {[["CLM-001","Office visit","Ready to review","neutral"],["CLM-002","Cardiac diagnostic","Authorization","alert"],["CLM-003","Office visit","Plan verification","alert"]].map(([id,service,status,tone])=><div className={styles.previewTableRow} key={id}><span>{id}</span><span>{service}</span><span className={tone==="alert"?styles.statusWarning:styles.statusNeutral}>{status}</span></div>)}
              </div>
              <div className={styles.previewBottom}><span className={styles.smallCheck}>✓</span> Claim review requires verified evidence before any submission.</div>
            </div>
          </div>
        </div>
      </div>
    </section>
    <section className={styles.platform} id="platform">
      <div className={styles.sectionIntro}><div className={styles.introTitle}><p className={styles.sectionKicker}>CONNECTED WORKFLOWS</p><h2>Every part of your practice.<br/>One place to work.</h2></div><p>Clinical and administrative teams need a shared view of the work—not another disconnected tool.</p></div>
      <div className={styles.moduleGrid}>{modules.map(module=><article className={styles.module} key={module.title}><span className={styles.moduleIcon} aria-hidden="true"><i className={styles[module.icon]}/></span><h3>{module.title}</h3><p>{module.copy}</p><ul>{module.items.map(item=><li key={item}>{item}</li>)}</ul><Link className={styles.moduleLink} href={rehearsal?entry:"/workspace?view="+module.key}>Explore workflow <span aria-hidden="true">→</span></Link></article>)}</div>
    </section>
    <section id="workflow" className={styles.workflow}>
      <div><p className={styles.sectionKicker}>THE FINANCIAL LIFECYCLE</p><h2>From encounter<br/>to reconciliation.</h2><p>A structured path from documentation through payer evidence and payment review, with professional verification at each clinical decision.</p><Link href={rehearsal?entry:"/workspace?view=claims"} className={styles.workflowLink}>Open claim workflow →</Link></div>
      <div className={styles.steps}>{[["Document","Review the encounter and required records."],["Validate","Check plan, codes, authorization and filing requirements."],["Approve","Resolve findings before a claim is approved."],["Reconcile","Review payment variance and appeal evidence."]].map(([title,copy],index)=><div key={title}><span className={styles.stepNumber}>{String(index+1).padStart(2,"0")}</span><div><h3>{title}</h3><p>{copy}</p></div></div>)}</div>
    </section>
    <section id="availability" className={styles.availability}><div><p className={styles.sectionKicker}>WORKSPACE ACCESS</p><h2>Explore MAJClinic.</h2><p>The workspace currently uses sample records. Actual patient records, payer transmissions, bookings and telehealth are not enabled. Do not enter real patient or insurance information.</p></div><Link href={entry} className={styles.primary}>{rehearsal?"Staff sign in":"Open workspace"} <span aria-hidden="true">→</span></Link></section>
    <footer className={styles.footer}><Link href="/" className={styles.footerBrand}>MAJClinic <small>MAJ HEALTH GROUP</small></Link><p>© 2026 MAJ Health Group</p><a href="#availability">Service availability</a></footer>
  </main>;
}
