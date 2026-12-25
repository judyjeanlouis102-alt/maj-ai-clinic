import test from 'node:test';
import assert from 'node:assert/strict';
import { payerSearchUrl, searchPayers, runSyntheticEligibility, syntheticEligibilityRequest } from '../src/lib/insurance-network.ts';
import { buildClaimRecord } from '../src/lib/claim-intake.ts';
import { getSubmissionAdapter } from '../src/lib/submission-adapters.ts';

test('payer search encodes input, stays on documented host', () => {
  const url = new URL(payerSearchUrl('Blue Cross & Blue Shield'));
  assert.equal(url.hostname, 'healthcare.us.stedi.com');
  assert.equal(url.searchParams.get('query'), 'Blue Cross & Blue Shield');
  assert.throws(() => payerSearchUrl('a'));
});
test('directory returns actual upstream data only', async () => {
  const entries = [{ payerId: 'example-only' }];
  const results = await searchPayers('test-secret', 'Aetna', async (url, opts) => {
    assert.equal(opts.headers.Authorization, 'test-secret');
    return Response.json({ items: entries });
  });
  assert.deepEqual(results, entries);
});
test('directory failure and malformed response are not fabricated', async () => {
  await assert.rejects(searchPayers('test-secret', 'Aetna', async () => new Response('', {status: 401})), /401/);
  await assert.rejects(searchPayers('test-secret', 'Aetna', async () => Response.json({oops: []})), /Unexpected/);
  await assert.rejects(searchPayers('', 'Aetna', async () => { throw new Error('must not call'); }), /not configured/);
});
test('eligibility sends only fixed synthetic data and distinguishes response', async () => {
  let calls = 0;
  const result = await runSyntheticEligibility('test-secret', async (url, opts) => {
    calls++;
    assert.equal(new URL(url).pathname, '/2026-06-01/eligibility-check');
    assert.equal(opts.method, 'POST');
    assert.deepEqual(JSON.parse(opts.body), syntheticEligibilityRequest());
    return Response.json({ fixture: true });
  });
  assert.equal(calls, 1);
  assert.equal(result.mode, 'synthetic-test');
  assert.deepEqual(result.response, {fixture: true});
  await assert.rejects(runSyntheticEligibility('test-secret', async () => new Response('', {status: 429})), /429/);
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
