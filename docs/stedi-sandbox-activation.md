# Stedi sandbox activation — 2026-12-25
Status: no account verification, no test API key, no vendor request, no real claim.
Public majclinic.com stays a non-commercial synthetic demonstration. The public
clinical/API hold remains unchanged. No funds were committed or infrastructure bought.

## No-cost test
1. Complete the official registration at https://portal.stedi.com/auth/sign-up
   using the account owner's secure authentication workflow. Verify email.
2. Keep the account at Sandbox; never upgrade or add a payment method without
   specific approval. Set Test mode, go to Developer > API keys, generate a
   test key with a descriptive name such as MAJClinic-eligibility-test.
3. Keep the key in an approved secret store. Never place it in Git, client
   JavaScript, screenshots, a chat message, or a public deployment. For an
   authorized isolated development terminal with Node and outbound access,
   securely inject it as STEDI_TEST_API_KEY. Run:
   `node scripts/stedi-sandbox-smoke.mjs`
   Do not configure STEDI_PRODUCTION_API_KEY or live approval flags.
4. The script sends ONE published fictional Aetna dependent eligibility example
   to the documented 270/271 endpoint only if a test_ key is available. It
   never submits claims. A successful result means the mock API returned a
   recognized benefits response, not payer coverage or production readiness.
   Network/HTTP/schema errors stop without automatic retry.
5. The app's existing guarded sandbox adapter now rejects non-test keys,
   disables credentialed redirects, uses the exact same published mock, and
   returns a minimal outcome instead of raw vendor data. Payer directory
   connectivity is separately unverified; Stedi lists the programmatic
   directory as a production-account feature. Do not interpret failed
   sandbox directory access as absence of payer coverage.

## Actual commercial claim submission is not free via Stedi
The free sandbox excludes even test claim API/SFTP submission. Production
pay-as-you-go starts with a prepaid balance of $25 and a payment card;
automatic recharge applies. No monthly minimum does not mean no initial or
per-transaction charges. Listed entry-tier rates: 837 submission $0.30,
270 eligibility $0.30, 835 adjudication $0.20, real-time 276 status $0.30.
277CA acknowledgments are free. A single 270 + 837 + ERA + real-time status
is $1.10 at those rates, excluding hosting, other transactions and rework.

Possible separate clinic-led channels include Availity Essentials for
sponsoring payers and Medicare MAC-provided no/at-cost claim software.
Neither is a free universal API for MAJClinic, and actual providers need
verified authority, approved enrollment, and approved environments. Do not
enroll using invented clinic NPI, TIN, or provider identity; do not submit
synthetic claims to production or automate portals against their terms.

## Sources
- https://www.stedi.com/docs/healthcare/billing
- https://www.stedi.com/docs/healthcare/test-claims-workflow
- https://www.stedi.com/docs/healthcare/api-reference/mock-requests-eligibility-checks
- https://www.stedi.com/docs/healthcare/api-reference/post-eligibility-check
- https://www.stedi.com/docs/healthcare/api-reference/get-search-payers
- https://www.stedi.com/pricing
- https://www.availity.com/essentials-plus/
- https://www.cms.gov/medicare/coding-billing/electronic-billing/how-to-enroll-medicare-electronic-data-interchange
- https://www.cms.gov/Regulations-and-Guidance/Guidance/Manuals/downloads/clm104c24.pdf
- https://www.hhs.gov/hipaa/for-professionals/faq/may-a-hipaa-covered-entity-or-business-associate-use-cloud-service-to-process-ephi/index.html

## Clinical release gates
The MAJClinic database is paused and both free Supabase slots are occupied.
Do not pause other projects or restore/migrate with charges. A BAA and risk
analysis on approved PHI hosting, clinic authorization, payer enrollments,
licensed code catalogs, independently reviewed exact plan rules and test
transaction verification remain necessary before actual clinical use.
