import assert from 'node:assert/strict';
const base=new URL(process.env.MAJ_SMOKE_BASE_URL||'http://127.0.0.1:4766');
if(!['127.0.0.1','localhost','[::1]'].includes(base.hostname))throw new Error('Run on a local demonstration build only.');
const checks=[
 ['/','GET',200],['/workspace','GET',200],['/workspace?view=claims','GET',200],['/workspace?view=refills','GET',200],['/refills','GET',307],['/api/clinical-scribe/refills','POST',503],['/workspace?view=scribe','GET',200],['/workspace?view=telehealth','GET',200],['/workspace?view=authorization','GET',200],['/workspace?view=insurance','GET',200],['/workspace?view=labs','GET',200],['/workspace?view=recovery','GET',200],['/demo','GET',200],['/clinical-scribe','GET',200],['/api/clinical-scribe','POST',503],['/api/clinical-scribe/transcribe','POST',503],['/login','GET',307],
 ...['dashboard','claims','risk','scribe','labs','scheduling','telehealth','insurance','billing','billing/rules'].map(path=>['/'+path,'GET',307]),
 ...['analyze','appointment-email','billing/claims','claim/analyze','claim/fix','claim/recover','claim/scribe-billing','claim/status','claim/submit-packet','claim/submit','claims/analyze','insurance/payers','insurance/eligibility-test','labs/analyze','policy-audit','risk/analyze','scheduling/list','scribe','telehealth-email','webhook','zoom/create-meeting'].map(path=>['/api/'+path,'POST',503]),
 ['/api/insurance/payers','GET',503],['/api/billing/claims','GET',503],
];
for(const [path,method,expected] of checks){
 const res=await fetch(new URL(path,base),{method,redirect:'manual',headers:{Origin:base.origin},...(method==='POST'?{body:'{}'}:{})});
 assert.equal(res.status,expected,path);
 if(expected===307){const target=new URL(res.headers.get('location'),base);assert.equal(target.pathname,'/workspace');const views={'/scribe':'scribe','/telehealth':'telehealth','/risk':'authorization','/insurance':'insurance','/labs':'labs','/claims':'claims','/scheduling':'schedule','/billing':'payments','/billing/rules':'payments','/refills':'refills'};if(views[path])assert.equal(target.searchParams.get('view'),views[path]);}
 if(expected===503){assert.equal(res.headers.get('cache-control'),'no-store');assert.match((await res.json()).error,/demonstration only/);}
 if(path==='/'){const html=await res.text();assert.match(html,/Explore sample workspace/);assert.match(html,/Clinical Scribe/);assert.match(html,/Medication Refills/);assert.match(html,/workspace\?view=refills/);assert.match(html,/sample records/);assert.doesNotMatch(html,/Open workspace demo|View demo|development demonstration/i);assert.match(html,/noindex, nofollow/);assert.doesNotMatch(html,/AI workspace|AI Operating System|AI HEALTHCARE OPERATING SYSTEM/i);}
 if(path==='/workspace')assert.match(await res.text(),/Operations dashboard/);
 if(path==='/workspace?view=scribe'){const html=await res.text();assert.match(html,/Clinical Scribe/);assert.match(html,/Clinical staff access/);assert.match(html,/Voice dictation/);assert.match(html,/Start recording/);assert.match(html,/fictional information/);assert.match(html,/Generate SOAP note/);assert.match(html,/not approved for patient records/);assert.match(html,/Encounter template/);assert.match(html,/Entire encounter/);assert.match(html,/Generate draft automatically/);assert.match(html,/Type notes/);assert.match(html,/Record voice/);}
 if(path==='/clinical-scribe'){const html=await res.text();assert.match(html,/Clinical access locked/);assert.match(html,/Telehealth &amp; billing review/);assert.doesNotMatch(html,/<textarea|<input|Start recording/);assert.equal(res.headers.get('permissions-policy'),'microphone=()');}
 if(path==='/workspace?view=telehealth'){const html=await res.text();assert.match(html,/Telehealth/);assert.match(html,/Check in sample visit/);assert.match(html,/Test my camera/);assert.match(html,/Live telehealth is not connected/);}
 if(path==='/workspace?view=authorization')assert.match(await res.text(),/Review authorization evidence/);
 if(path==='/workspace?view=insurance')assert.match(await res.text(),/Payer families/);
 if(path==='/workspace?view=labs')assert.match(await res.text(),/Compare sample results/);
 if(path==='/workspace?view=recovery')assert.match(await res.text(),/Prepare sample appeal/);
 if(path==='/workspace?view=refills'){const html=await res.text();assert.match(html,/Medication Refills/);assert.match(html,/Refill inbox/);assert.match(html,/New refill request/);assert.match(html,/Not a prescription service/);}
 if(path==='/workspace?view=claims')assert.match(await res.text(),/Claims workspace/);
 if(path==='/demo')assert.match(await res.text(),/fictional scenarios/);
 console.log(method,path,res.status);
}
console.log(checks.length+'/'+checks.length+' public demo checks passed');

