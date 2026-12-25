// Isolated, no-PHI eligibility smoke test. No web/API route imports this module.
// Uses the published Aetna dependent mock (not a real patient) from:
// https://www.stedi.com/docs/healthcare/api-reference/mock-requests-eligibility-checks
import { pathToFileURL } from "node:url";

const endpoint = "https://healthcare.us.stedi.com/2026-06-01/eligibility-check";

// The values in Stedi's mock example must match exactly.
function mockRequest() {
  return {
    payerId: "60054",
    provider: { npi: "1999999984" },
    subscriber: { name: { person: { firstName: "John", lastName: "Doe" } }, memberId: "AETNA9wcSu" },
    dependent: { name: { person: { firstName: "Jordan", lastName: "Doe" } }, dateOfBirth: "2001-07-14" },
    encounter: { services: [{ value: "30", system: "STC" }] },
  };
}

const object = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

export async function runSandboxCheck(key, transport = fetch) {
  // Never send a production key or allow externally supplied request data.
  if (typeof key !== "string" || !/^test_[A-Za-z0-9_-]+$/.test(key) || key === "test_placeholder") {
    throw new Error("A Stedi test_ API key is required. Production and missing keys are refused.");
  }
  let response;
  try {
    response = await transport(endpoint, {
      method: "POST",
      headers: { Authorization: key, Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(mockRequest()),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("Stedi sandbox network request failed; no automatic retry.");
  }
  // Do not print vendor response bodies, request bodies, key, or raw exception strings.
  if (!response.ok) throw new Error("Stedi sandbox HTTP " + response.status + "; no automatic retry.");
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("Stedi sandbox response is not JSON.");
  }
  if (!object(result) || typeof result.id !== "string" ||
      !/^ec_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result.id) ||
      (result.errors !== undefined && (!Array.isArray(result.errors) || result.errors.length !== 0)) ||
      !Array.isArray(result.plans) || result.plans.length === 0 ||
      !result.plans.some((plan) => object(plan) && object(plan.benefits) && Array.isArray(plan.benefits.statuses) && plan.benefits.statuses.some((entry) => object(entry) && entry.status === "ACTIVE_COVERAGE" && object(entry.service) && entry.service.system === "STC" && entry.service.value === "30"))) {
    throw new Error("Sandbox response lacks expected eligibility evidence; review privately before proceeding.");
  }
  // This establishes only a mock response, not coverage, plan match, adjudication, or live credentials.
  return { mode: "SANDBOX_ONLY", fixture: "Aetna published dependent mock", endpointVersion: "2026-06-01", mockBenefitsResponseReceived: true, realEligibilityVerified: false, realClaimSubmitted: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await runSandboxCheck(process.env.STEDI_TEST_API_KEY), null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Stedi sandbox check failed.");
    process.exitCode = 1;
  }
}
