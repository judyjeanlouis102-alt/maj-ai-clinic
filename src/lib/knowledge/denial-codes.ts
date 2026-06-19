export const DENIAL_CODE_KNOWLEDGE = `
COMMON DENIAL LOGIC:

CO-50:
Medical necessity denial. Require symptoms, diagnosis linkage, severity, risk, exam findings, failed treatment, or management impact.

CO-97:
Bundled or not separately payable. Check modifier need, bundled service rules, or remove non-payable line.

CO-16:
Missing information. Add missing payer ID, NPI, member ID, modifier, diagnosis linkage, documentation, or medical records.

CO-18:
Duplicate claim. Clarify corrected claim, replacement claim, or unpaid original claim.

CO-22:
Coordination of benefits issue. Add primary payer information or correct payer responsibility.

PR-204:
Service not covered under plan. Appeal only if policy or benefit supports coverage.

CO-45:
Charge exceeds fee schedule. Usually not a medical necessity appeal issue.
`;