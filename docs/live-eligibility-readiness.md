# Phase 4 — production eligibility entry point (2026-12-25)
Draft dependency: Phase 3. Production remains disabled. No PHI, claims, billable, or live payer transactions performed; no credentials created or disclosed.

## What changed
- Implement real 270/271 via documented Stedi 2026-06-01 endpoint and exact canonical payer directory. Preserve ID leading zeros. Require medical payer, supported transaction and verified active eligibility transaction enrollment when required. CMS HETS/MBI lookup explicitly blocked until provider HETS attestation, trusted U.S. network/IP hop traceability and correct setup. No substitute payer guessing.
- Query only a stored, validated, self-subscriber primary professional claim on a single past/current service date. Use clinic-verified billing NPI, exact member ID, DOB and name. Same-day request omits date per docs; other requests use encounter.dates.service.start.
- Explicit role and per-claim confirmation, environment switch MAJ_STEDI_ELIGIBILITY_LIVE_APPROVED=true (not set), existing clinical and billing switches, audit record. Unique clinic/claim/digest/date reservation before external call; no blind retry if result or recording unknown. Stedi's eligibility API may charge per transaction; the workspace requires typing CHECK ELIGIBILITY for authorized actual draft.
- Validate returned identity, canonical payer/aliases, NPI, service date, unique named plan and unambiguous STC 30 active status. Missing/different information remains review required. Candidate summary, not raw eligibility response or raw X12, persisted and returned to authorized staff.
- Preflight cannot pass reviewed plan without recorded active candidate referencing the exact persisted payload digest and service date. Service-provisioned independently reviewed claim evidence must populate eligibilityReference (real Stedi response id) and verifiedPlanName with exact response plan name AND verify actual product, plan ID, region, contract, clinical documentation, authorization, plan criteria and pricing. Name and active status alone are not sufficient.
- No automated eligibility renewal; unknown attempts or missing/mixed identifiers require authorized clearinghouse reconciliation. Other service types, family/dependent/COB, multiple date claims, payer contracts/plan data, non-public policy edits, and real clinical review remain outside current functionality.

## Official vendor sources
- https://www.stedi.com/docs/healthcare/api-reference/post-eligibility-check — production 270/271 request and response; test keys simulate only.
- https://www.stedi.com/docs/healthcare/eligibility-plan-details — plan names optional/ambiguous; not exact benefit coverage or contract.
- https://www.stedi.com/docs/healthcare/api-reference/get-payer — canonical payer record; support/enrollment and aliases.
- https://www.stedi.com/docs/healthcare/send-eligibility-checks — service-date and CMS traceability details.
- https://www.stedi.com/docs/healthcare/transaction-enrollment — payer/provider enrollment and CMS HETS separately.
- https://www.stedi.com/docs/healthcare/billing — free sandbox mock eligibility only; production account needed for test claims.
- https://www.stedi.com/pricing — verified list tiers $0.30/check up to 250; $0.30/837 claim up to 500, other transactions separately priced. https://www.stedi.com/blog/introducing-pay-as-you-go-pricing — initial balance starts $25, auto recharge; no spending authorization.
- https://supabase.com/docs/guides/platform/hipaa-projects — BAA, HIPAA add-on, high-compliance setup, service requirements. https://supabase.com/docs/guides/deployment/shared-responsibility-model — Team or higher.
- https://vercel.com/docs/security/compliance — eligible Pro/Enterprise BAA. https://vercel.com/docs/pricing — $350/month BAA add-on; actual subscription and other fees separate.
- https://www.ama-assn.org/practice-management/cpt/cpt-licensing-frequently-asked-questions-faqs — applicable license required.

## Prerequisites and staging
Verified current user Supabase organization Free with both permitted active projects occupied; MAJClinic inactive, no restoration. Preserve other projects. Stedi signup verification not confirmed; credential not configured. Before PHI: owner approves costs, vendor agreements, clinic provider authorization, signed agreements, sanctioned hosting environment, independent security/clinical review, data rights.
1. Select a paid or alternative compliant hosting architecture and verify exact quotes/terms before purchasing. Do not use Free/Hobby PHI infrastructure.
2. Restore or migrate MAJClinic in staging under owner-approved plan, apply reviewed Phase 2/3/4 schema with tenant/RLS tests and audit. Phase 4 migration must be reviewed/tested before applying, not executed here.
3. Complete Stedi registration; securely generate test API key. Test mock 270/271 and, with production account test key, 837P test edits and synthetic 277CA/835. Test key never use for live eligibility. Do not record test response as production evidence.
4. Obtain exact payer directory, provider enrollment, verified actual clinic authority and versioned plan policies, licensed code sets and provider contracts. Establish independently authorized role/evidence review. Verify HETS attestation/traceability before adding traditional Medicare.
5. Validate recorded candidate and reviewed profile/evidence, adverse cases, ledger unique constraints, tenant boundaries, authorization, no retries, actual test environment responses. No live enablement before approved acceptance and cost.
6. After authorized pilot, enable separate flags server-side; monitor eligibility spend, API status, review queue and ERA discrepancies. Never auto-submit a real claim solely because a plan reports active coverage.

## Verification
42 Node tests passed (33 prior, 9 additional) using fictional records and injected mock HTTP transports; no full app build, browser test, database migration, vendor live tests or production deployment done. 
