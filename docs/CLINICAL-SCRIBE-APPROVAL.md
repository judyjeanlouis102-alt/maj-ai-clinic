# Clinical Scribe activation — reviewed preparation, not production approval

Public www.majclinic.com and majclinic.com always deny the clinical APIs, including on
Vercel when stale clinical flags are present. The public staff access page accepts no
patient text or audio. The old generic scribe endpoint is retired. The approved private
mode never activates the general claims, scheduling or other clinical routes.

## Required before any PHI
1. Legal/clinical/security owners approve signed applicable BAAs (hosting, database,
   transcription and relevant subcontractors), HIPAA risk analysis, applicable state
   recording consent, privacy notices, policies and clinic workforce training.
2. Dedicated approved clinical infrastructure, not the public project: private
   database/auth, encrypted storage and backups, tested restore, secrets manager,
   TLS, restricted ingress, rate limiting and login abuse protection. The TLS ingress
   must strip incoming forwarded headers, set Host and X-Forwarded-Proto itself, and
   prevent direct access to the app port. Do not use shared project credentials.
   Disable payload logging/recording, third-party trackers, error replay and caches
   throughout the browser/app/proxy/database/vendor path. Use managed devices and
   inactivity/session timeout, revoke sessions and membership on departure.
3. Review and apply schema/clinical-scribe-preparation.sql only to that approved
   database; run Supabase security/database advisors and role/grant review.
   The private schema must not be exposed in Data API settings. Server-only service
   key permits scoped RPCs; provision only active verified clinicians with
   app_metadata role clinician/provider, verified TOTP MFA, and explicit membership
   and assigned encounter. Provision encounter labels/references from approved
   clinic data without importing public records. No open registration/encounter
   creation. Clinician ID is taken only from verified server auth, never client input.
   Restrict access to the service key; rotate, log access and use an isolated project.
4. Deploy dedicated HTTPS clinical origin; configure these server-side values only
   with independently verified approval documentation, not invented references:
   - MAJ_DEPLOYMENT_MODE=approved-clinical-scribe; MAJ_SCRIBE_ENABLE=true
   - MAJ_SCRIBE_APPROVED_ORIGIN (dedicated exact HTTPS origin; public site disallowed)
   - MAJ_SCRIBE_APPROVAL_EXPIRES_AT (ISO expiration, renew only after re-review)
   - MAJ_SCRIBE_HOSTING_BAA_REF, MAJ_SCRIBE_DATABASE_APPROVAL_REF,
     MAJ_SCRIBE_SECURITY_ACCEPTANCE_REF, MAJ_SCRIBE_CLINIC_APPROVAL_REF
   - NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
     MAJ_SUPABASE_INTERNAL_URL if appropriate, MAJ_SCRIBE_DATABASE_SERVICE_KEY
   - NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY must not be 1; VERCEL must not be 1.
   The references are attestations, not self-verifying legal evidence.
5. Independently approve the transcription organization's BAA, exact endpoint/model,
   project, retention and permitted PHI configuration. Confirm current eligibility
   with vendor in writing; do not use generic/OpenAI personal keys or assume that
   every model is covered. Configure only then:
   - MAJ_SCRIBE_DICTATION_ENABLE=true
   - MAJ_SCRIBE_TRANSCRIPTION_BAA_REF, MAJ_SCRIBE_TRANSCRIPTION_RETENTION_REF,
     MAJ_SCRIBE_TRANSCRIPTION_MODEL_APPROVAL_REF
   - MAJ_SCRIBE_TRANSCRIPTION_MODEL=gpt-transcribe
   - MAJ_SCRIBE_TRANSCRIPTION_API_KEY, MAJ_SCRIBE_TRANSCRIPTION_PROJECT
   Transcription uses fixed OpenAI file endpoint with bounded recordings (3 min
   browser limit, 8 MiB server limit), clinician consent acknowledgment per recording,
   no auto upload, no application storage of raw audio, no retry, no prompt or
   patient identifier sent separately. Vendor necessarily receives spoken content.
   Audio/transcript may remain in browser memory until discarded or page closed;
   vendor retention depends on verified contract/configuration. Transcription may
   incur metered charges; no funding/payment authorization is implied.
6. Verify authentication/MFA, consent, browser microphone recording on desktop and
   phones, session expiry/revocation, cross-clinic access, recovery/backups, audit
   monitoring, vendor failure, secure ingress, body/rate limits, real provider
   connectivity using synthetic recordings. Obtain independent security and clinic
   acceptance before any real patient. Do not enable merely because unit tests pass.
7. Monitor and regularly revalidate approvals; remove enable flags or expiry to
   stop new processing. Retain clinical records per reviewed retention policy.
   History is append-only reviewed **unsigned** drafts; provider signature, legal
   EHR record/amendment, patient portal, ambient continuous dictation, automatic
   coding, and claim submission are outside this clinical Scribe release.
   
References: https://www.hhs.gov/hipaa/for-professionals/special-topics/health-information-technology/cloud-computing/index.html ;
https://help.openai.com/en/articles/8660679-getting-a-business-associate-agreement-for-the-openai-api ;
https://developers.openai.com/api/docs/guides/speech-to-text ;
https://supabase.com/docs/guides/api/securing-your-api .
