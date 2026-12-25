// Tab-memory only, never persist clinical content in browser storage.
type Handoff = { diagnosis: string; patientNote: string };
let pending: Handoff | undefined;
export function setPriorAuthHandoff(value: Handoff) { pending = value; }
export function takePriorAuthHandoff() { const value = pending; pending = undefined; return value; }
