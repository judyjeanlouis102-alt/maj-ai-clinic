import assert from 'node:assert/strict';
const base = new URL(process.env.MAJ_SMOKE_BASE_URL || 'http://127.0.0.1:4766');
if (!['localhost','127.0.0.1','[::1]'].includes(base.hostname)) throw new Error('Run against local isolated build only.');
const cases = [
  ['/', 'GET', 200],
  ['/dashboard', 'GET', 307],
  ['/insurance', 'GET', 307],
  ['/api/insurance/payers?query=Aetna', 'GET', 401],
  ['/api/claim/submit', 'POST', 403],
  ['/api/claim/submit', 'POST', 403, 'https://untrusted.example'],
  ['/api/claim/submit', 'POST', 401, base.origin],
  ['/api/scribe', 'POST', 401, base.origin],
  ['/api/webhook', 'POST', 503],
];
for (const [path, method, status, origin] of cases) {
  const response = await fetch(new URL(path,base), {
    method, redirect: 'manual', headers: origin ? {Origin:origin} : {},
    ...(method === 'POST' ? {body:'{}'} : {})
  });
  console.log(method, path, response.status);
  assert.equal(response.status, status);
  if (path === '/') {
    const html = await response.text();
    for (const expected of ['MAJClinic','Clinical Operations','healthcare works.','Synthetic records only','Claim review','Professional verification required','/login','id="platform"','id="workflow"']) assert.ok(html.includes(expected),expected);
    assert.doesNotMatch(html,/AI workspace|AI Operating System|AI HEALTHCARE OPERATING SYSTEM|Claims AI/i);
  }
}
