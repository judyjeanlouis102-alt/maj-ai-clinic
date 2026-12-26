import Link from "next/link";
import {headers} from "next/headers";
import {approvedScribeRequest} from "@/lib/clinical-scribe";
import ClinicalScribe from "./ClinicalScribe";
import styles from "./scribe.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Clinical Scribe | MAJClinic",robots:{index:false,follow:false}};
export default async function Page(){
 const ready=approvedScribeRequest(await headers());
 return <main className={styles.root}>
  <header className={styles.header}><Link href="/">MAJ<span>Clinic</span></Link><Link href="/workspace?view=scribe">Scribe overview</Link></header>
  <div className={styles.shell}><p className={styles.eyebrow}>CLINICAL DOCUMENTATION</p><h1>Clinical Scribe</h1>
   {ready?<ClinicalScribe/>:<section className={styles.card}><span className={styles.flag}>Clinical access locked</span><h2>Secure patient documentation &amp; dictation</h2><p>Designed for assigned patient encounters, typed SOAP notes, clinician-reviewed voice transcription and an auditable documentation history.</p><div className={styles.grid}><article><h3>Patient documentation</h3><p>Requires approved healthcare hosting, a clinic-approved database and authorized clinician access with MFA.</p></article><article><h3>Voice dictation</h3><p>Requires separately approved transcription services and recording consent. Audio is not accepted here.</p></article></div><p className={styles.notice}>Do not enter real patient information on the public website. Your clinic administrator must complete deployment and vendor approval before clinical access is enabled.</p><Link className={styles.button} href="/workspace?view=scribe">Try practice voice dictation</Link></section>}
  </div>
 </main>;
}
