import type { ClaimRecord } from "@/lib/claim-intake";
import type { WorkflowDecision } from "@/lib/workflow-engine";

export type SubmissionAdapterResult = {
ok: boolean;
adapter: string;
externalId: string;
status: "QUEUED" | "SUBMITTED" | "NEEDS_REVIEW" | "BLOCKED" | "ERROR";
message: string;
submittedAt?: string;
rawResponse?: unknown;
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
rawResponse?: unknown;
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

export class MockSubmissionAdapter implements SubmissionAdapter {
name = "MockSubmissionAdapter";
async submitClaim(input: {claim: ClaimRecord; workflow: WorkflowDecision; packet: string}): Promise<SubmissionAdapterResult> {
return {
ok: false, adapter: this.name, externalId: "",
status: input.workflow.status === "BLOCKED" ? "BLOCKED" : "NEEDS_REVIEW",
message: "Simulation only. No claim was transmitted. A verified clearinghouse connection and human review are required.",
rawResponse: {source: "mock", transmitted: false}
};
}
async checkStatus(externalId: string): Promise<SubmissionStatusResult> {
return {ok: false, adapter: this.name, externalId, status: "UNKNOWN",
message: "No payer status is available from the simulation adapter.", checkedAt: nowIso()};
}
}
export function getSubmissionAdapter(kind?: string): SubmissionAdapter {
if ((kind || "mock").trim().toLowerCase() !== "mock") throw new Error("Live submission adapter not configured.");
return new MockSubmissionAdapter();
}
