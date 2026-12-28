import Link from "next/link";
import Image from "next/image";
import styles from "./page.module.css";
import { isIsolatedRehearsal } from "@/lib/release-mode";

const modules = [
  {title:"Clinical Scribe", copy:"Organize encounter statements into unsigned SOAP drafts and review missing documentation before clinical approval.", items:["Structured SOAP notes","Documentation review"], icon:"doc", key:"scribe"},
  {title:"Revenue cycle", copy:"Review professional claims, identify potential denials and prepare evidence for professional approval.", items:["Claim review & payer rules","Reimbursement & appeals"], icon:"claim", key:"claims"},
  {title:"Medication Refills", copy:"Organize existing-medication renewal requests, document clinician review, and prepare a prescriber handoff.", items:["Refill request inbox","Review and follow-up history"], icon:"doc", key:"refills"},
  {title:"Practice operations", copy:"Coordinate the work behind every visit, from appointment schedules to patient-facing care workflows.", items:["Appointment workflow","Telehealth workspace"], icon:"calendar", key:"schedule"},
];

export default function LandingPage() {
  const rehearsal = isIsolatedRehearsal();
  const entry = rehearsal ? "/login" : "/workspace";
  return <main className={styles.page}>
    <header className={styles.header}>
      <nav className={styles.nav} aria-label="Main navigation">
        <Link href="/" className={styles.brand} aria-label="MAJClinic home"><span className={styles.brandMark} aria-hidden="true">M<span>+</span></span><span>MAJ<span className={styles.brandLight}>Clinic</span><small>MAJ HEALTH GROUP</small></span></Link>
        <div className={styles.navLinks}><a href="#evaluation">Specialties</a><a href="#trust">Trust &amp; safety</a><a href="#founder">Founder</a><a href="#pilot">Founding practice</a></div>
        <Link href={entry} className={styles.navButton}>{rehearsal?"Staff sign in":"Explore sample workspace"}</Link>
      </nav>
    </header>
    <section className={styles.hero}>
      <div className={styles.heroInner}>
        <div className={styles.heroCopy}>
          <p className={styles.eyebrow}>PRIOR AUTHORIZATION & PRACTICE OPERATIONS</p>
          <h1>Find missing documentation.<br/><em>Before the next handoff.</em></h1>
          <p className={styles.lead}>Explore how independent practices could organize prior authorization, documentation review and claims readiness in one place, without replacing their current EHR.</p>
          <div className={styles.actions}><Link href={rehearsal?entry:"/workspace?view=authorization"} className={styles.primary}>Explore sample authorization workflow</Link><a href="#trust" className={styles.secondary}>Read trust &amp; safety</a><a href="mailto:info@majhealthgroup.org?subject=MAJClinic%20demo%20inquiry" className={styles.secondary}>Request a demo</a></div>
          <p className={styles.heroNotice}>Evaluation only. Fictional records; no real patient data, live payer transactions, validated EHR integrations, or online paid enrollment.</p>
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
      <div className={styles.sectionIntro}><div className={styles.introTitle}><p className={styles.sectionKicker}>CONNECTED WORKFLOWS</p><h2>Explore the wider workflow.</h2></div><p>The following sample workflows are available to explore. Real-world operation is not represented by the demonstration.</p></div>
      <div className={styles.moduleGrid} style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(245px,100%),1fr))"}}>{modules.map(module=><article className={styles.module} key={module.title}><span className={styles.moduleIcon} aria-hidden="true"><i className={styles[module.icon]}/></span><h3>{module.title}</h3><p>{module.copy}</p><ul>{module.items.map(item=><li key={item}>{item}</li>)}</ul><Link className={styles.moduleLink} href={rehearsal?entry:"/workspace?view="+module.key}>Explore workflow </Link></article>)}</div>
    </section>
    <section id="workflow" className={styles.workflow}>
      <div><p className={styles.sectionKicker}>THE FINANCIAL LIFECYCLE</p><h2>From encounter<br/>to reconciliation.</h2><p>A structured path from documentation through payer evidence and payment review, with professional verification at each clinical decision.</p><Link href={rehearsal?entry:"/workspace?view=claims"} className={styles.workflowLink}>Open claim workflow →</Link></div>
      <div className={styles.steps}>{[["Document","Review the encounter and required records."],["Validate","Check plan, codes, authorization and filing requirements."],["Approve","Resolve findings before a claim is approved."],["Reconcile","Review payment variance and appeal evidence."]].map(([title,copy],index)=><div key={title}><span className={styles.stepNumber}>{String(index+1).padStart(2,"0")}</span><div><h3>{title}</h3><p>{copy}</p></div></div>)}</div>
    </section>

    <section id="evaluation" className={styles.platform} style={{paddingTop:56,paddingBottom:45}}>
      <div className={styles.sectionIntro}><div className={styles.introTitle}><p className={styles.sectionKicker}>EVALUATE WITH SAMPLE RECORDS</p><h2>Designed around the work your team does.</h2></div><p>Explore a relevant scenario, then try the sample workflow. These examples are fictional, not real patient cases or verified payer policies.</p></div>
      <div className={styles.moduleGrid}>
       {[{title:"Rheumatology",example:"Infusion authorization",copy:"Explore how staff could identify an unsigned encounter draft, missing supporting documentation, and a pending coverage check.",view:"authorization"},{title:"Internal medicine",example:"Encounter documentation",copy:"See a sample encounter-to-documentation workflow, including review and follow-up before any billing decision.",view:"scribe"},{title:"Orthopedics",example:"Procedure readiness",copy:"Explore a sample procedure and documentation review queue before administrative handoff.",view:"claims"}].map(scenario=><article key={scenario.title} className={styles.module}><p className={styles.sectionKicker} style={{flex:"initial",marginBottom:8}}>{scenario.example}</p><h3>{scenario.title}</h3><p>{scenario.copy}</p><Link className={styles.moduleLink} href={rehearsal?entry:"/workspace?view="+scenario.view}>Open sample workflow</Link></article>)}
      </div>
    </section>
    <section id="trust" className={styles.platform} style={{paddingTop:20,paddingBottom:48}}>
      <div className={styles.sectionIntro}><div className={styles.introTitle}><p className={styles.sectionKicker}>TRUST &amp; SAFETY</p><h2>Transparent about what is ready.</h2></div><p>We believe practices should see the limits of a product as clearly as its features. This is our current public evaluation scope, not a security certification.</p></div>
      <div className={styles.moduleGrid}>
        <article className={styles.module}><h3>Privacy boundary</h3><p>Use fictional records only. Ordinary live clinical and insurance transaction APIs are restricted in the public demonstration release. Never enter patient names, member IDs, real notes or other protected health information.</p><strong style={{fontSize:13,color:"#315771"}}>Sample-record evaluation only</strong></article>
        <article className={styles.module}><h3>Clinical oversight</h3><p>Documentation and claims examples are for human review, not clinical decisions, coverage determinations, or guaranteed reimbursement. The demo does not validate payer policy or submit a claim.</p><strong style={{fontSize:13,color:"#315771"}}>Qualified review required</strong></article>
        <article className={styles.module}><h3>Deployment readiness</h3><p>Production clinical use is not enabled. Appropriate business associate agreements, privacy and security assessments, validated integrations, and clinic approval must be completed before processing real clinical information.</p><strong style={{fontSize:13,color:"#795724"}}>Production readiness pending</strong></article>
      </div>
      <section id="founder" aria-labelledby="founder-title" style={{marginTop:30,border:"1px solid #dfe7eb",padding:"26px 24px",borderRadius:12,background:"#f6f9fb",lineHeight:1.65}}>
        <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:24,marginBottom:24}}>
          <Image src="/founder/judy-jean-louis.webp" alt="Professional portrait of Judy Jean Louis, founder of MAJ Health Group" width={176} height={176} unoptimized style={{display:"block",width:176,height:176,objectFit:"contain",borderRadius:14,border:"1px solid #d3dfe4",boxShadow:"0 6px 18px rgba(21,45,67,0.12)",flexShrink:0}} />
          <div style={{flex:"1 1 240px",minWidth:0}}>
        <p className={styles.sectionKicker} style={{marginBottom:6}}>FOUNDER &amp; RESEARCH BACKGROUND</p>
        <h3 id="founder-title" style={{fontSize:"clamp(26px,3vw,36px)",fontWeight:740,letterSpacing:"-1px",margin:"0 0 4px"}}>Judy Jean Louis</h3>
        <p style={{fontSize:16,fontWeight:600,color:"#315771",margin:"0 0 16px"}}>Founder, MAJ Health Group · International Medical Graduate (IMG) · Epilepsy Researcher</p>
        <p style={{fontSize:15,color:"#536879",margin:0,maxWidth:900}}>Judy Jean Louis combines medical education, public-health research, U.S. healthcare experience and healthcare software development. His work at MAJClinic focuses on designing administrative tools that respect clinical oversight and support independent medical practices.</p>
          </div>
        </div>
        <div className={styles.moduleGrid} style={{gap:14}}>
          <article className={styles.module} style={{background:"#fff",padding:20}}><h3 style={{fontSize:20}}>Medical education</h3><p style={{marginBottom:12}}>Graduated from medical school at Université Notre-Dame d’Haïti, Faculty of Medicine and Health Sciences (2014–2022). Identified as an International Medical Graduate (IMG) in the American Epilepsy Society abstract record.</p><p style={{margin:0}}>Currently preparing for the United States Medical Licensing Examination (USMLE), with the goal of becoming a neurologist in the United States.</p></article>
          <article className={styles.module} style={{background:"#fff",padding:20}}><h3 style={{fontSize:20}}>Research &amp; healthcare</h3><p style={{marginBottom:12}}>Research interests include neurology, epilepsy stigma, community health and social inclusion. Conducted a cross-sectional survey involving 308 Haitian adults.</p><p style={{margin:0}}>U.S. direct-support healthcare experience and Good Clinical Practice (GCP) coursework through NIDA, informing an interest in clinical research and patient-centered systems.</p></article>
          <article className={styles.module} style={{background:"#fff",padding:20}}><h3 style={{fontSize:20}}>Healthcare technology</h3><p style={{marginBottom:12}}>Healthcare software development, AI-assisted coding, web application prototyping and administrative workflow automation.</p><p style={{margin:0}}>Product focus: claims review, prior authorization, clinical documentation workflows, appointment management and healthcare data privacy. Prototypes are not represented as clinically validated systems.</p></article>
        </div>
        <article style={{marginTop:18,background:"#fff",border:"1px solid #d9e5e9",borderRadius:10,padding:"20px 22px"}}>
          <p className={styles.sectionKicker} style={{marginBottom:7}}>PUBLISHED CONFERENCE ABSTRACT</p>
          <h4 style={{fontSize:20,fontWeight:700,lineHeight:1.35,margin:"0 0 9px"}}>Epilepsy Stigma and Public Perception in Haiti: Results from a Cross-Sectional Community Survey</h4>
          <p style={{fontSize:15,color:"#536879",margin:"0 0 12px"}}>American Epilepsy Society (AES) Annual Meeting, Denver, Colorado · Abstract 1.405 · Published November 17, 2026 · Presented December 5, 2026.</p>
          <p style={{fontSize:15,color:"#536879",margin:"0 0 13px"}}>A study of 308 adults exploring epilepsy knowledge, stigma, and social inclusion in Haiti. The AES record identifies Judy Jean Louis as presenting author. The publication is a conference abstract, not a claim of a full peer-reviewed journal article.</p>
          <a href="https://aesnet.org/abstractslisting/epilepsy-stigma-and-public-perception-in-haiti-results-from-a-cross-sectional-community-survey" className={styles.moduleLink} target="_blank" rel="noopener noreferrer">View the official AES abstract</a>
        </article>
        <article style={{marginTop:16,padding:"18px 20px",borderRadius:10,background:"#e9f0f3"}}>
          <h4 style={{fontSize:18,fontWeight:700,margin:"0 0 6px"}}>Academic recognition</h4><p style={{fontSize:15,color:"#536879",margin:"0 0 10px"}}>Recognized among past national baccalaureate laureates at the Groupe Excellence Plus event in Haiti in 2014, as reported by Le Nouvelliste.</p><a href="https://lenouvelliste.com/article/135091/gep-the-ten-national-laureates-in-the-spotlight" className={styles.moduleLink} target="_blank" rel="noopener noreferrer">Read the independent coverage</a>
        </article>
        <p style={{fontSize:13,color:"#536879",margin:"18px 0 0"}}>Professional background is provided for transparency. MAJClinic does not provide medical services or represent U.S. physician licensure. All current public workflows use fictional data.</p>
      </section>
    </section>
    <section id="pilot" className={styles.platform} style={{paddingTop:16,paddingBottom:48}}>
      <div className={styles.sectionIntro}><div className={styles.introTitle}><p className={styles.sectionKicker}>FOUNDING PRACTICE PROGRAM</p><h2>Start with one workflow.</h2></div><p>Proposed evaluation and pricing for independent practices, subject to commercial, legal, and technical readiness. No payment or subscription is available on this page.</p></div>
      <div className={styles.moduleGrid}>
        <article className={styles.module}><h3>15-minute walkthrough</h3><p>Explore fictional prior-authorization, claims and documentation examples. See whether the proposed workflow matches your team’s needs.</p><Link className={styles.moduleLink} href={rehearsal?entry:"/workspace?view=authorization"}>Explore free sample workspace</Link></article>
        <article className={styles.module}><h3>14-day evaluation</h3><p>Proposed no-PHI evaluation using fictional records and practice-level estimates only. Establish a baseline and agree on a measurable administrative goal. No EHR migration.</p><strong style={{fontSize:13,color:"#315771"}}>No charge for the proposed evaluation</strong></article>
        <article className={styles.module}><h3>Founding practice</h3><div style={{fontSize:35,fontWeight:720,letterSpacing:"-1px",marginBottom:9}}>$149 <span style={{fontSize:15,fontWeight:500,color:"#536879"}}>/ month</span></div><p>Proposed introductory subscription after the evaluation and required approvals. No long-term commitment proposed. No checkout is active; pricing and availability are not binding.</p><a className={styles.moduleLink} href="#availability">Service availability</a></article>
      </div>
      <div style={{marginTop:22,padding:"20px 24px",background:"#f0f4f6",borderRadius:10,color:"#193950",lineHeight:1.6}}><a href="mailto:info@majhealthgroup.org?subject=MAJClinic%20founding%20practice%20inquiry" className={styles.primary} style={{marginBottom:12}}>Inquire about an evaluation</a><p style={{fontSize:14,marginBottom:18}}>Email info@majhealthgroup.org for a practice inquiry. Do not send patient records, insurance identifiers or other sensitive information. An inquiry is not a purchase or reservation.</p><h3 style={{fontSize:18,fontWeight:700,marginBottom:8}}>What success would look like</h3><p style={{fontSize:15,margin:0}}>Agree on a sample workflow and measure time to review, missing items identified, and staff feedback. No savings or reimbursement outcomes are promised. We do not publish customer logos, outcome claims or endorsements without genuine evidence and permission.</p></div>
    </section>
    <section id="availability" className={styles.availability}><div><p className={styles.sectionKicker}>WORKSPACE ACCESS</p><h2>Explore MAJClinic.</h2><p>The workspace currently uses sample records. Actual patient records, payer transmissions, bookings and telehealth are not enabled. Do not enter real patient or insurance information.</p></div><Link href={entry} className={styles.primary}>{rehearsal?"Staff sign in":"Open workspace"} </Link></section>
    <footer className={styles.footer}><Link href="/" className={styles.footerBrand}>MAJClinic <small>MAJ HEALTH GROUP</small></Link><p>© 2026 MAJ Health Group</p><a href="#trust">Trust &amp; safety</a><a href="#founder">Founder</a><a href="#pilot">Founding practice</a><a href="mailto:info@majhealthgroup.org">Contact MAJ Health Group</a></footer>
  </main>;
}
