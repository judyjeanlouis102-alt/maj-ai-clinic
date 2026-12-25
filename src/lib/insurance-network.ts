// Stedi's documented 2026 eligibility API. Only synthetic tests are exposed
// until clinic-specific payer enrollment and privacy approvals are in place.
const ROOT = "https://healthcare.us.stedi.com";
export const PAYER_FAMILIES = [
  "Aetna", "UnitedHealthcare", "Cigna", "Elevance Health / Anthem",
  "Blue Cross Blue Shield", "Humana", "Centene", "Molina Healthcare",
  "Kaiser Permanente", "Highmark", "Oscar Health", "EmblemHealth",
  "Fidelis Care", "Healthfirst", "Medicare", "Medicaid", "TRICARE",
  "Workers Compensation", "Self-Pay", "Other",
] as const;

export function syntheticEligibilityRequest() {
  return {
    payerId: "87726",
    provider: { npi: "1999999984" },
    subscriber: {
      dateOfBirth: "1970-01-01", memberId: "UHC202649",
      name: { person: { firstName: "John", lastName: "Doe" } },
    },
    encounter: { services: [{ system: "STC", value: "30" }] },
  };
}

export function payerSearchUrl(query: string) {
  const q = query.trim();
  if (q.length < 2 || q.length > 120) throw new Error("Enter a payer name or identifier between 2 and 120 characters.");
  const url = new URL(ROOT + "/2024-04-01/payers/search");
  url.searchParams.set("query", q);
  return url.toString();
}

export async function searchPayers(key: string, query: string, request: typeof fetch = fetch) {
  if (!key) throw new Error("Stedi test API key is not configured.");
  const response = await request(payerSearchUrl(query), {
    headers: { Authorization: key, Accept: "application/json" },
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Payer directory request failed (" + response.status + ").");
  const data = await response.json();
  if (!Array.isArray(data.items)) throw new Error("Unexpected payer directory response.");
  return data.items.slice(0, 50);
}

export async function runSyntheticEligibility(key: string, request: typeof fetch = fetch) {
  if (!key) throw new Error("Stedi test API key is not configured.");
  const response = await request(ROOT + "/2026-06-01/eligibility-check", {
    method: "POST",
    headers: { Authorization: key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(syntheticEligibilityRequest()), cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("Eligibility test failed (" + response.status + ").");
  const data = await response.json();
  return { mode: "synthetic-test", response: data, notice: "Not an actual patient's benefits; no coverage decision." };
}
