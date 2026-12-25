# MAJ Clinic release gates — December 2026

This is a staging hardening/payer-directory integration, not a certified clinical or live claim platform.
No patient data, production secrets or paid transactions are required for the unit tests.

## Run and deploy safely
- Node 24; npm ci; npm test; npx tsc --noEmit; npm run build.
- Use an isolated staging Supabase project and synthetic records; do not point previews at live patient data.
- Existing Supabase project was observed inactive; before restoring, review access policies and secure the currently deployed site. No production restore or deployment was performed.
- Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for staging. No service key in browser. Assign approved staff via trusted auth app_metadata.role (admin, clinic_admin, clinician, provider, biller, staff). No self-assignable roles.
- Before production, implement/test organization membership and tenant RLS for every resource; role checks alone do not establish clinic ownership. Revoke shared/legacy credentials where applicable, review session refresh and MFA, log access without clinical text.
- Scheduling/telehealth and notification routes are intentionally blocked until organization-scoped cross-project access, verified recipients, secure video and vendor privacy controls are implemented.
- Keep MAJ_CLINICAL_PROCESSING_APPROVED unset/false until applicable BAAs, risk assessment, approved vendor configuration and validation are complete. The existing clinical APIs are drafts, not medical determinations. Do not enter real PHI in staging.
- Airtable integration requires an approved base, status field schema, scoped secret, privacy approval; do not expose webhook publicly without secret authentication.
- STEDI_TEST_API_KEY must be a verified **test** key (never a production key); set MAJ_STEDI_TEST_APPROVED=true only for synthetic testing. Payer-directory results do not establish clinic enrollment or benefit coverage.
- The eligibility route uses a fixed synthetic example only; mock fetch tests do not establish actual remote connectivity. A real test key and vendor sandbox E2E check are required.

## Payer network rollout
Start with Medicare (correct MAC), state Medicaid and managed Medicaid, UHC, Aetna, Cigna, BCBS (correct local plan), Humana, Elevance, Centene/Molina, and actual clinic payer mix. Search exact payer IDs in clearinghouse directory, confirm each transaction type and enrollment. No payer is marked live solely because its name is listed.
1. 270/271 eligibility: test subscriber/dependent, in/out-of-network benefit details, unknown member and timeout handling, avoid treating eligibility as guarantee of payment.
2. 837P claim submission: build signed/approved claim lines, units/modifiers, diagnosis pointers, provider/patient identifiers and claims control id; submit only after clinic-specific enrollment and sandbox validation. Preserve idempotency.
3. 999/277CA acknowledgments, 276/277 claim status, 835 ERA/remittance: persist authentic vendor events with tenant authorization, reconcile trace IDs, denials, corrections and duplicate prevention.
4. Prior authorization: validate payer, product, service, policy source, dates, plan coverage, enrollment and actual authorization reference. Never use an unsupported generic rule or AI estimate as approval.
5. Denial recovery and appeals: evidence-only drafts for certified billing/clinical review. No unsupervised filing.
6. Scheduling, telehealth, clinical notes, labs: verify tenant isolation, consent, approved record retention, access controls, clinical validation, notification delivery, and vendor agreements.

## Acceptance criteria
Track transaction-level payer coverage against actual clinic claim volume (not number of payer names). Target majority only after successful enrolled-provider test/production evidence. No live claims or patient benefit checks are implemented here. No payer acceptance, payment, HIPAA certification, or compliance guarantee.

Official vendor references:
- https://www.stedi.com/healthcare
- https://www.stedi.com/docs/healthcare
- https://www.hhs.gov/hipaa/for-professionals/covered-entities/sample-business-associate-agreement-provisions/index.html

After building with isolated placeholder keys and integration approvals disabled, run `npm run start -- --hostname 127.0.0.1 --port 4766` then `npm run test:smoke`. This smoke test checks public landing, protected UI redirects, unauthorized API access, CSRF and disabled webhook; it deliberately cannot target remote production. It is not a substitute for authenticated cross-tenant and vendor sandbox tests.
