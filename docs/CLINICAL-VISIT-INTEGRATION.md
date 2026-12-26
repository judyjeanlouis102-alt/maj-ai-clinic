# MAJClinic: connected clinical visit preparation

**No real patient activation, vendor agreement, account purchase or transaction
has been approved.** The public deployment is synthetic-only. Clinical APIs
remain fail-closed on the public domain, including stale environment values.

## Previous video and lower-cost replacement

The prior June 2026 implementation embedded a hosted public meet.jit.si room
derived from an appointment query parameter. Jitsi states its public integration
endpoint is for testing, not production; it also processes the room URL.
Do not restore that pattern. See https://jitsi.org/api/ and
https://jitsi.org/meet-jit-si-privacy/.

Doxy.me offers an individual provider free plan with one-to-one video and
a no-fee BAA. The free room is provider-specific, not an embedded EHR API.
The vendor must confirm whether individual coverage is appropriate for the
clinician's actual organizational relationship; multiple providers in one
clinic need clinic-level coverage verified with the vendor. Clinic plans,
premium functions, hosting, transcription and real clearinghouse traffic
may cost money. Verify the current terms before any use.
- https://help.doxy.me/en/articles/8272813-baa-how-do-i-get-a-baa-with-doxy-me
- https://doxy.me/site/media/doxy-me-free-vs-premium
- https://help.doxy.me/en/articles/12325434-doxy-me-basics-what-patients-and-providers-need-to-know
- https://telehealth.hhs.gov/providers/telehealth-policy/hipaa-for-telehealth-technology

## Integrated clinician and billing workflow
1. Authorized clinician signs in with MFA to the dedicated approved clinical
   host, selects an assigned encounter, and sees a virtual workflow only if
   that encounter was independently provisioned as virtual. An individual
   room must be verified by another administrator, assigned to the exact
   clinic/clinician, active and unexpired. Only an exact HTTPS Doxy room URL
   shape is permitted. No room URL is constructed from a patient identifier,
   published in the public site or used as proof of vendor approval.
2. Provider opens the official Doxy provider portal in another window and
   invites the verified patient through the clinic-approved private channel.
   The patient waits in the provider room; the provider verifies identity,
   location, consent, suitability, and the correct room before attesting
   start in MAJClinic. A waiting-room URL is not a unique patient authentication
   token. The connector does not automatically send invitations, create
   Doxy accounts, embed video, record calls or claim knowledge of call status.
3. Doctor types SOAP notes during the call, or uses separately approved
   clinician dictation. Doxy video and MAJClinic clinical notes remain
   separately authenticated. On-device speech is optional, requires
   independently approved managed device/browser and installed English
   language pack; the implementation demands processLocally and never falls
   back to cloud recognition. Availability varies by browser. No model service
   key or per-minute vendor fee for supported on-device speech; hardware,
   clinician support, compliance and other platform costs still apply.
   Use only clinician-provided speech; pause/mute the call or use a headset
   and verify applicable recording consent. Server authorization/audit is
   required for each local dictation session. Remote transcription remains
   separately gated and may incur charges. No audio or clinical text is
   transmitted to Doxy by MAJClinic.
4. Clinician marks the call complete, reviews and saves an immutable unsigned
   SOAP note. Start/end status is a clinician attestation rather than vendor
   telemetry. Create one idempotent billing-review packet linked to the
   exact encounter and saved note. No automatic code selection, signature,
   signed record, bill or claim is produced; a revised note requires a
   reviewed amendment/supersession workflow, not a duplicate packet.
5. MFA-authenticated, independently provisioned billing staff can view only
   their clinic's packet and source note, audited. They must obtain signed
   documentation, verify actual patient/plan/eligibility, authorization,
   service codes, modifiers, place of service, contract and enrollment, and
   hand off to the separate guarded claim ledger for professional approval.
   The new queue is not a link to an actual transmitted 837P; those live
   transactions remain blocked by the separate billing activation gates.
   A future reviewed integration needs a verified patient/encounter identifier
   mapping with database constraints to the existing claim ledger.

## Activation checklist (no credentials or production operations in this task)
- Arrange a properly licensed clinician and verify individual provider account,
  actual BAA coverage, clinic video and invitation policies. Do not accept
  legally binding agreements on behalf of an unverified provider.
- Obtain approved dedicated healthcare hosting/auth/database and independent
  security acceptance using CLINICAL-SCRIBE-APPROVAL.md. Do not use the current
  public Vercel project or reactivate an unapproved database for real PHI.
- Apply clinical-scribe-preparation.sql, then clinical-visit-preparation.sql
  only to the approved database. Provision active memberships, actual assigned
  encounters, virtual encounter rows, billing memberships, verified rooms and
  expiry references through the clinic's restricted administrator process.
  Confirm RLS/grants and backups. No real migrations ran here.
- Set MAJ_VISIT_ENABLE=true, MAJ_VISIT_VENDOR=doxy-me,
  MAJ_VISIT_VIDEO_APPROVAL_REF, MAJ_VISIT_IDENTITY_CONSENT_POLICY_REF,
  MAJ_VISIT_INVITATION_POLICY_REF only after review, in approved clinical mode.
  Enable MAJ_VISIT_BILLING_HANDOFF_ENABLE and MAJ_VISIT_BILLING_REVIEW_POLICY_REF
  only after review. Optional on-device mode: MAJ_SCRIBE_LOCAL_DICTATION_ENABLE,
  MAJ_SCRIBE_LOCAL_DEVICE_APPROVAL_REF, MAJ_SCRIBE_LOCAL_PRIVACY_APPROVAL_REF.
  References are not themselves legal evidence. Do not invent them.
- Validate real identities, MFA, revoked membership, room expiry, consent,
  cross-tenant isolation and audit, exact end-to-end call on distinct phones/
  computers using authorized fictional appointments, microphone and headset
  compatibility, signed-note design and payer-specific review. Activate real
  transactions only after responsible clinic approval. No live call has been
  tested in this task. No service spend assumed.
- If clinic/provider already has approved hosting and the individual BAA is
  suitable, basic video can add $0 in subscription fees. If not, remaining
  infrastructure and vendor verification cannot be completed at $0 by code
  alone. No paid plan, contract or funding is approved.

## Local verification
Run npm test, npm run lint -- --max-warnings=0, npx tsc --noEmit, npm run build,
and the public smoke script. The ephemeral SQL rehearsal is
`MAJ_PGLITE_MODULE=/path/to/pglite/dist/index.js node scripts/rehearse-clinical-visit-sql.mjs`;
use an isolated install of PGlite, no production credentials. Tests cover
database schema compilation, actor/clinic access, readiness order, immutable
note link, idempotency and denied direct access. Not a security certification.
