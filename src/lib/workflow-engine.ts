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
nextAction = "Human review required before submission.";
assignedQueue = "review";
} else {
status = "NEEDS_REVIEW";
nextAction = "Verify coding, payer requirements, enrollment and provider approval before real submission.";
assignedQueue = "review";
}

const timeline: WorkflowEvent[] = [
{
timestamp: nowIso(),
type: "INTAKE_CAPTURED",
message: `Claim intake captured.`,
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
return {ok: false, status: workflow.status === "BLOCKED" ? "BLOCKED" : "NEEDS_REVIEW",
message: "No transmission performed. Verified clearinghouse connection required.",
workflowId: workflow.workflowId, trackingId: workflow.trackingId, timeline: workflow.timeline};
}
