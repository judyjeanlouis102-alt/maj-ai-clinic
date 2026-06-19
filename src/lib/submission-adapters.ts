import type { ClaimRecord } from "@/lib/claim-intake";
import type { WorkflowDecision } from "@/lib/workflow-engine";

export type SubmissionAdapterResult = {
ok: boolean;
adapter: string;
externalId: string;
status: "QUEUED" | "SUBMITTED" | "NEEDS_REVIEW" | "BLOCKED" | "ERROR";
message: string;
submittedAt?: string;
rawResponse?: any;
};

export type SubmissionStatusResult = {
ok: boolean;
adapter: string;
externalId: string;
status:
| "QUEUED"
| "SUBMITTED"
| "ACCEPTED"
| "REJECTED"
| "DENIED"
| "PAID"
| "UNKNOWN";
message: string;
checkedAt: string;
rawResponse?: any;
};

export interface SubmissionAdapter {
name: string;
submitClaim(input: {
claim: ClaimRecord;
workflow: WorkflowDecision;
packet: string;
}): Promise<SubmissionAdapterResult>;

checkStatus(externalId: string): Promise<SubmissionStatusResult>;
}

function nowIso() {
return new Date().toISOString();
}

function buildExternalId(prefix: string) {
return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export class MockSubmissionAdapter implements SubmissionAdapter {
name = "MockSubmissionAdapter";

async submitClaim(input: {
claim: ClaimRecord;
workflow: WorkflowDecision;
packet: string;
}): Promise<SubmissionAdapterResult> {
const { workflow, claim } = input;

if (workflow.status === "BLOCKED") {
return {
ok: false,
adapter: this.name,
externalId: buildExternalId("MOCK-BLOCKED"),
status: "BLOCKED",
message: "Mock adapter blocked submission due to workflow blockers.",
submittedAt: nowIso(),
rawResponse: {
payer: claim.payer.name || "Unknown",
workflowStatus: workflow.status,
},
};
}

if (workflow.status === "NEEDS_REVIEW") {
return {
ok: true,
adapter: this.name,
externalId: buildExternalId("MOCK-REVIEW"),
status: "NEEDS_REVIEW",
message: "Mock adapter routed claim to review before simulated submission.",
submittedAt: nowIso(),
rawResponse: {
payer: claim.payer.name || "Unknown",
workflowStatus: workflow.status,
},
};
}

return {
ok: true,
adapter: this.name,
externalId: buildExternalId("MOCK-SUB"),
status: "SUBMITTED",
message: "Mock adapter submitted the claim successfully.",
submittedAt: nowIso(),
rawResponse: {
payer: claim.payer.name || "Unknown",
workflowStatus: workflow.status,
},
};
}

async checkStatus(externalId: string): Promise<SubmissionStatusResult> {
let status: SubmissionStatusResult["status"] = "SUBMITTED";
let message = "Claim is in simulated submitted state.";

if (externalId.includes("BLOCKED")) {
status = "REJECTED";
message = "Claim was blocked before submission.";
} else if (externalId.includes("REVIEW")) {
status = "QUEUED";
message = "Claim is queued in simulated review workflow.";
} else if (externalId.includes("SUB")) {
status = "ACCEPTED";
message = "Claim was accepted in the simulated workflow.";
}

return {
ok: true,
adapter: this.name,
externalId,
status,
message,
checkedAt: nowIso(),
rawResponse: {
source: "mock",
},
};
}
}

export function getSubmissionAdapter(kind?: string): SubmissionAdapter {
const normalized = (kind || "mock").trim().toLowerCase();

switch (normalized) {
case "mock":
default:
return new MockSubmissionAdapter();
}
}
