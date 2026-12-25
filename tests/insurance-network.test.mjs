import test from 'node:test';
import assert from 'node:assert/strict';
import { payerSearchUrl, searchPayers, runSyntheticEligibility, syntheticEligibilityRequest } from '../src/lib/insurance-network.ts';
import { buildClaimRecord } from '../src/lib/claim-intake.ts';
import { getSubmissionAdapter } from '../src/lib/submission-adapters.ts';

test('payer search encodes input, stays on documented host', () => {
  const url = new URL(payerSearchUrl('Blue Cross & Blue Shield'));
  assert.equal(url.hostname, 'payers.us.stedi.com');
  assert.equal(url.searchParams.get('query'), 'Blue Cross & Blue Shield');
  assert.throws(() => payerSearchUrl('a'));
});
test('directory returns actual upstream data only', async () => {
  const entries = [{ payerId: 'example-only' }];
  const results = await searchPayers('test_secret', 'Aetna', async (url, opts) => {
    assert.equal(opts.headers.Authorization, 'test_secret');
    return Response.json({ items: entries });
  });
  assert.deepEqual(results, entries);
});
test('directory failure and malformed response are not fabricated', async () => {
  await assert.rejects(searchPayers('test_secret', 'Aetna', async () => new Response('', {status: 401})), /401/);
  await assert.rejects(searchPayers('test_secret', 'Aetna', async () => Response.json({oops: []})), /Unexpected/);
  await assert.rejects(searchPayers('', 'Aetna', async () => { throw new Error('must not call'); }), /not configured/);
});
test('eligibility sends only fixed synthetic data and distinguishes response', async () => {
  let calls = 0;
  const result = await runSyntheticEligibility('test_secret', async (url, opts) => {
    calls++;
    assert.equal(new URL(url).pathname, '/2026-06-01/eligibility-check');
    assert.equal(opts.method, 'POST');
    assert.deepEqual(JSON.parse(opts.body), syntheticEligibilityRequest());
    assert.equal(opts.redirect, "error");
    return Response.json({id: "ec_11111111-1111-4111-8111-111111111111", plans:[{benefits:{statuses:[{status:"ACTIVE_COVERAGE", service:{system:"STC",value:"30"}}]}}], private:"never returned"});
  });
  assert.equal(calls, 1);
  assert.equal(result.mode, 'synthetic-test');
  assert.equal(result.mockBenefitsResponseReceived, true);
  assert.equal(result.realEligibilityVerified, false);
  assert.equal(result.realClaimSubmitted, false);
  assert.equal(result.response, undefined);
  await assert.rejects(runSyntheticEligibility('test_secret', async () => new Response('', {status: 429})), /429/);
});
test('intake does not misinterpret ZIP, payer ID or charges as CPT', () => {
  const record = buildClaimRecord('Patient: Example Person\nZIP: 10001\nPayer ID: 87726\nTotal charge: 12345\nCPT: 99213, G0008\nICD-10: Z23, M54.50');
  assert.deepEqual(record.procedureCodes.map(p => p.code), ['99213','G0008']);
  assert.deepEqual(record.diagnosisCodes, ['Z23','M54.50']);
  assert.equal(record.procedureCodes[0].units, undefined);
});
test('mock never reports transmission or accepted status', async () => {
  const adapter = getSubmissionAdapter('mock');
  const result = await adapter.submitClaim({claim:{},workflow:{status:'READY_TO_SUBMIT'},packet:''});
  assert.equal(result.ok, false);
  assert.equal(result.status,'NEEDS_REVIEW');
  assert.equal(result.externalId,'');
  assert.equal((await adapter.checkStatus('MOCK-SUB-123')).status,'UNKNOWN');
  assert.throws(() => getSubmissionAdapter('live'), /not configured/);
});

test('sandbox and directory refuse live keys without contacting vendor', async () => {
  let calls=0;
  const noRequest=async()=>{calls++;throw new Error("unexpected request");};
  for(const key of ["production_example","live_secret","test_",""]){
    await assert.rejects(runSyntheticEligibility(key,noRequest),/non-test keys refused/);
    await assert.rejects(searchPayers(key,"Aetna",noRequest),/non-test keys refused/);
  }
  assert.equal(calls,0);
});
test('eligibility sandbox does not treat arbitrary successful HTTP as a valid response', async () => {
  for(const data of [{fixture:true}, {id:"ec_11111111-1111-4111-8111-111111111111",plans:[null]}, {id:"ec_11111111-1111-4111-8111-111111111111",plans:[{benefits:{statuses:[{}]}}], errors:[{}]}]){
    await assert.rejects(runSyntheticEligibility("test_secret",async()=>Response.json(data)),/Unexpected sandbox response/);
  }
});
