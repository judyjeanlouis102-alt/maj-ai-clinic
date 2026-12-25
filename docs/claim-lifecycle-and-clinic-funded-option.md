# Claim lifecycle and clinic-funded launch option — 2026-12-25

The public production site remains a sample-only workspace. The separate
guarded clinical billing code now includes the actual read-only Stedi
Claims Lifecycle timeline GET endpoint. It requires a production credential,
an independently authorized clinic member, a stored verified Stedi receipt,
exact professional submission ID, PCN, payer ID and original charge. It
retrieves bounded pages, rejects unknown events, mismatched or duplicate
events, and ambiguous/resubmitted claims. It returns only identifiers,
timestamps, acknowledgment status and payment amounts; never raw vendor
records or bank details. Financial entries do not prove EFT/check settlement.
No resource or vendor call was made. The clinical gate is unchanged; tests
use injected transport, not a live Stedi account. 277CA/835 history display
does not substitute for real-time 276/277 inquiries, automated event
discovery, correction/resubmission, or full ERA/EFT reconciliation.

## No spending route

Verified on 2026-12-25: Stedi free sandbox supports mock eligibility only;
even test claim submission requires a production account. Pay-as-you-go
requires a card and initial balance starting at $25; the vendor offers
provider-paid integrated accounts (each clinic contracts and pays directly).
For new integrated apps, OAuth registration requires a production Stedi
account, app approval and clinic installation/consent. No assumption that
MAJ's registration or access is free. Seek written fee waiver or clinic-backed
pilot before activation; obtain clinic authorization and separate per-clinic
credential storage before implementing production OAuth. No clinic enrollment
details or actual credentials are available. Do not invent clinic identity.
Availity Essentials supports free submission to sponsoring payers for approved
providers, including eligible batch EDI transactions, but does not establish a
free universal API or clinic authorization. Prefer a clinic-sponsored deployment
on its approved infrastructure or vendor if it agrees. No costs transferred,
agreements accepted or portal automation attempted.

Supabase status from connected project list: MAJClinic INACTIVE, MAJ Care OS
and AI MarketPlace ACTIVE_HEALTHY; two free projects used. User directed
preserving both. Vercel Hobby is not the approved PHI environment; don't
enable live clinical paths without applicable BAA and security review.
The user must identify an actual authorized pilot clinic and its clearinghouse
arrangement or approve a funded vendor and hosting path. Never submit a
synthetic claim to a production payer.

Sources:
https://www.stedi.com/docs/healthcare/api-reference/get-claim-timeline
https://www.stedi.com/docs/healthcare/api-reference/get-claim-record
https://www.stedi.com/blog/introducing-the-claims-lifecycle-api-endpoints
https://www.stedi.com/docs/healthcare/billing
https://www.stedi.com/docs/healthcare/test-claims-workflow
https://www.stedi.com/blog/how-to-bill-providers-for-payer-transactions
https://www.stedi.com/docs/healthcare/oauth-apps-setup
https://www.availity.com/essentials-plus/
https://essentials.availity.com/availity/help-open/oxy_ex-1/onb-essentials-provider-help/EDI/transactions_through_portal/_topics/c_batch_transactions_through_portal_setup.html
https://supabase.com/docs/guides/platform/billing-on-supabase
https://supabase.com/docs/guides/platform/hipaa-projects
https://vercel.com/docs/security/compliance
https://www.hhs.gov/hipaa/for-professionals/faq/may-a-hipaa-covered-entity-or-business-associate-use-cloud-service-to-store-or-process-ephi/index.html
