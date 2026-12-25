# MAJClinic premium workspace release — December 25, 2026

The public homepage now presents the MAJClinic clinical operations brand in
an original navy, ivory and gold design, not an imitation of a proprietary
EHR. It links directly to an integrated sample-record workspace. The
availability section and workspace specify that real patient information,
payer submission, real appointments and payments are unavailable.

Public workspace behavior:
- six fictional claims with actual deterministic evaluation from the existing
  synthetic payer rule engine; only a passing check is eligible for sample
  acknowledgment; no claim submission;
- a filterable queue and state-derived dashboard counts;
- four fictional appointment status workflows; no appointment transmission;
- a sample documentation checklist, not clinical approval;
- payment variance review, sample appeal draft and reset;
- all state is ephemeral browser state, no free-text patient fields, no
  storage of clinic data, no external API requests or active credentials.

The middleware still rejects every public API route before accessing
authentication or vendor services and redirects protected routes to the
public workspace; isolated rehearsal access stays separately guarded.
Database is still paused, two other free projects are preserved, and
production clearinghouse/hosting approvals are not in place. Live clinical
use and commercial transactions remain disabled.

Validation before promotion: lint zero warnings/errors, TypeScript,
58 existing unit tests, optimized build with loopback synthetic Supabase
placeholders, 38 HTTP checks with stale live flags. Local graphical
Chromium absent in the execution environment (installed wrapper has no
underlying binary); optional local Playwright script provided for a browser
with Chromium. Hosted desktop UI checks passed: all six claim scenarios
(one acknowledged, five blocked), appointment check-in and completion,
documentation checklist, payment discrepancy, appeal preparation and reset.
The dedicated mobile browser test was not run.
