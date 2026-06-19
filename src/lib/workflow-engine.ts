import type { ClaimRecord } from "@/lib/claim-intake";
import type { ClaimValidationResult } from "@/lib/claim-validation";
import type { PayerRuleResult } from "@/lib/payer-rules";
import type { DocumentationIntelligenceResult } from "@/lib/documentation-intelligence";

export type WorkflowStatus =
| "DRAFT"
| "NEEDS_REVIEW"
| "READY_TO_SUBMIT"
| "BLOCKED"
| "QUEUED"
| "SUBMITTED"
| "REJECTED"
| "DENIED"
| "PAID";

export type WorkflowEvent = {
timestamp: string;
type: string;
message: string;
};

export type WorkflowDecision = {
workflowId: string;
trackingId: string;
status: WorkflowStatus;
nextAction: string;
assignedQueue: "draft" | "review" | "submission";
timeline: WorkflowEvent[];
};

function nowIso() {
return new Date().toISOString();
}

function buildId(prefix: string) {
return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export function buildWorkflowDecision(params: {
claim: ClaimRecord;
validation: ClaimValidationResult;
payerRules: PayerRuleResult;
docs: DocumentationIntelligenceResult;
}) : WorkflowDecision {
const { claim, validation, payerRules } = params;

const hasPayerBlocker = payerRules.issues.some((i) => i.severity === "BLOCKER");
const hasValidationBlocker = validation.blockers.length > 0;
const hasWarnings = validation.warnings.length > 0 || payerRules.issues.length > 0;

let status: WorkflowStatus = "DRAFT";
let nextAction = "Complete the claim intake.";
let assignedQueue: "draft" | "review" | "submission" = "draft";

if (hasValidationBlocker || hasPayerBlocker) {
status = "BLOCKED";
nextAction = "Resolve blockers before submission.";
assignedQueue = "draft";
} else if (hasWarnings) {
status = "NEEDS_REVIEW";
nextAction = "Human review recommended before submission.";
assignedQueue = "review";
} else {
status = "READY_TO_SUBMIT";
nextAction = "Queue the claim for submission.";
assignedQueue = "submission";
}

const timeline: WorkflowEvent[] = [
{
timestamp: nowIso(),
type: "INTAKE_CAPTURED",
message: `Claim intake captured for ${claim.patient.fullName || "unknown patient"}.`,
},
{
timestamp: nowIso(),
type: "STRUCTURED_RECORD_CREATED",
message: `Structured claim record created with ${claim.diagnosisCodes.length} diagnosis code(s) and ${claim.procedureCodes.length} procedure code(s).`,
},
{
timestamp: nowIso(),
type: "VALIDATION_COMPLETED",
message: `Validation completed with score ${validation.score}.`,
},
{
timestamp: nowIso(),
type: "PAYER_RULES_EVALUATED",
message: `Payer rule engine evaluated profile ${payerRules.payerKey}.`,
},
{
timestamp: nowIso(),
type: "WORKFLOW_DECISION_ASSIGNED",
message: `Workflow assigned status ${status}.`,
},
];

return {
workflowId: buildId("WF"),
trackingId: buildId("TRK"),
status,
nextAction,
assignedQueue,
timeline,
};
}

export function buildSubmissionDecision(workflow: WorkflowDecision) {
if (workflow.status === "BLOCKED") {
return {
ok: false,
status: "BLOCKED",
message: "Submission blocked. Resolve blockers before sending the claim.",
workflowId: workflow.workflowId,
trackingId: workflow.trackingId,
timeline: [
...workflow.timeline,
{
timestamp: nowIso(),
type: "SUBMISSION_BLOCKED",
message: "Claim was not submitted because blockers remain unresolved.",
},
],
};
}

if (workflow.status === "NEEDS_REVIEW") {
return {
ok: true,
status: "NEEDS_REVIEW",
message: "Claim routed to review queue before simulated submission.",
workflowId: workflow.workflowId,
trackingId: workflow.trackingId,
submittedAt: nowIso(),
timeline: [
...workflow.timeline,
{
timestamp: nowIso(),
type: "QUEUED_FOR_REVIEW",
message: "Claim queued for manual or supervisory review.",
},
],
};
}

return {
ok: true,
status: "SUBMITTED",
message: "Claim submitted to simulated payer workflow.",
workflowId: workflow.workflowId,
trackingId: workflow.trackingId,
submittedAt: nowIso(),
timeline: [
...workflow.timeline,
{
timestamp: nowIso(),
type: "QUEUED_FOR_SUBMISSION",
message: "Claim queued for submission.",
},
{
timestamp: nowIso(),
type: "SUBMITTED",
message: "Claim submitted to simulated payer workflow.",
},
],
};
}
