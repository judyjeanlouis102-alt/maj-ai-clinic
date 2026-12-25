import test from "node:test";
import assert from "node:assert/strict";
import { runSandboxCheck } from "../scripts/stedi-sandbox-smoke.mjs";

const fixture = () => ({
  id: "ec_11111111-1111-4111-8111-111111111111",
  plans: [{ benefits: { statuses: [{ status: "ACTIVE_COVERAGE", service: {system:"STC",value:"30"} }] } }],
});

test("sandbox smoke sends only one fixed official synthetic request and returns no patient data", async () => {
  let count = 0;
  const output = await runSandboxCheck("test_unit_fake", async (url, options) => {
    count++;
    assert.equal(url, "https://healthcare.us.stedi.com/2026-06-01/eligibility-check");
    assert.equal(options.headers.Authorization, "test_unit_fake");
    assert.equal(options.redirect, "error");
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body), {
      payerId: "60054",
      provider: { npi: "1999999984" },
      subscriber: { name: { person: { firstName: "John", lastName: "Doe" } }, memberId: "AETNA9wcSu" },
      dependent: { name: { person: { firstName: "Jordan", lastName: "Doe" } }, dateOfBirth: "2001-07-14" },
      encounter: { services: [{ value: "30", system: "STC" }] },
    });
    return Response.json({ ...fixture(), rawData: "not returned" });
  });
  assert.equal(count, 1);
  assert.equal(output.mockBenefitsResponseReceived, true);
  assert.equal(output.realEligibilityVerified, false);
  assert.equal(output.realClaimSubmitted, false);
  assert.equal(output.rawData, undefined);
});

test("no outbound request without a test key", async () => {
  let count = 0;
  for (const key of [undefined, "", "live_secret", "production_x", "test_", "test_placeholder", "test_ x"]) {
    await assert.rejects(runSandboxCheck(key, async () => { count++; }), /test_ API key is required/);
  }
  assert.equal(count, 0);
});

test("network failure and HTTP failure are sanitized and never retried", async () => {
  let count = 0;
  await assert.rejects(runSandboxCheck("test_unit_fake", async () => {
    count++; throw new Error("private key or patient info");
  }), { message: "Stedi sandbox network request failed; no automatic retry." });
  await assert.rejects(runSandboxCheck("test_unit_fake", async () => {
    count++; return new Response("private body", { status: 403 });
  }), { message: "Stedi sandbox HTTP 403; no automatic retry." });
  assert.equal(count, 2);
});

test("malformed, error or empty mock response cannot count as a pass", async () => {
  for (const data of [null, {}, { ...fixture(), errors: [{ detail: "not returned" }] }, { ...fixture(), plans: [] }, { ...fixture(), plans: [{ benefits: { statuses: [] } }] }]) {
    await assert.rejects(runSandboxCheck("test_unit_fake", async () => Response.json(data)), /lacks expected eligibility evidence/);
  }
  await assert.rejects(runSandboxCheck("test_unit_fake", async () => new Response("not JSON")), /not JSON/);
});
