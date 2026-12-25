// Stedi's documented 2026 eligibility API. Only synthetic tests are exposed
// until clinic-specific payer enrollment and privacy approvals are in place.
const ROOT = "https://healthcare.us.stedi.com";
const DIRECTORY_ROOT = "https://payers.us.stedi.com";
function requireTestKey(key: string) {
  if (!/^test_[A-Za-z0-9_-]+$/.test(key) || key === "test_placeholder") throw new Error("Stedi test API key not configured; non-test keys refused.");
}
export const PAYER_FAMILIES = [
  "Aetna", "UnitedHealthcare", "Cigna", "Elevance Health / Anthem",
  "Blue Cross Blue Shield", "Humana", "Centene", "Molina Healthcare",
  "Kaiser Permanente", "Highmark", "Oscar Health", "EmblemHealth",
  "Fidelis Care", "Healthfirst", "Medicare", "Medicaid", "TRICARE",
  "Workers Compensation", "Self-Pay", "Other",
] as const;

// Published Stedi Aetna dependent mock; exact values, never real patient input.
export function syntheticEligibilityRequest() {
  return {
    payerId: "60054",
    provider: { npi: "1999999984" },
    subscriber: { name: { person: { firstName: "John", lastName: "Doe" } }, memberId: "AETNA9wcSu" },
    dependent: { name: { person: { firstName: "Jordan", lastName: "Doe" } }, dateOfBirth: "2001-07-14" },
    encounter: { services: [{ value: "30", system: "STC" }] },
  };
}

export function payerSearchUrl(query: string) {
  const q = query.trim();
  if (q.length < 2 || q.length > 120) throw new Error("Enter a payer name or identifier between 2 and 120 characters.");
  const url = new URL(DIRECTORY_ROOT + "/2024-04-01/payers/search");
  url.searchParams.set("query", q);
  return url.toString();
}

export async function searchPayers(key: string, query: string, request: typeof fetch = fetch) {
  requireTestKey(key);
  const response = await request(payerSearchUrl(query), {
    headers: { Authorization: key, Accept: "application/json" },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Payer directory request failed (" + response.status + ").");
  const data = await response.json();
  if (!Array.isArray(data.items)) throw new Error("Unexpected payer directory response.");
  return data.items.slice(0, 50);
}

export async function runSyntheticEligibility(key: string, request: typeof fetch = fetch) {
  requireTestKey(key);
  const response = await request(ROOT + "/2026-06-01/eligibility-check", {
    method: "POST",
    headers: { Authorization: key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(syntheticEligibilityRequest()), cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Eligibility test failed (" + response.status + ").");
  const data = await response.json();
  if (!data || typeof data.id !== "string" || !/^ec_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id) ||
      (data.errors !== undefined && (!Array.isArray(data.errors) || data.errors.length !== 0)) ||
      !Array.isArray(data.plans) || !data.plans.some((plan: {benefits?: {statuses?: Array<{status?: string; service?: {system?: string; value?: string}} | null>}} | null) => Array.isArray(plan?.benefits?.statuses) && plan.benefits.statuses.some(entry => entry?.status === "ACTIVE_COVERAGE" && entry.service?.system === "STC" && entry.service?.value === "30"))) {
    throw new Error("Unexpected sandbox response; benefits not verified.");
  }
  return { mode: "synthetic-test", mockBenefitsResponseReceived: true, realEligibilityVerified: false, realClaimSubmitted: false, notice: "Stedi published Aetna mock; no actual patient benefits or coverage decision." };
}
