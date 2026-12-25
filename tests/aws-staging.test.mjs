import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serverSupabaseEndpoint } from '../src/lib/supabase-endpoint.ts';
import { evaluatePayerRules } from '../src/lib/payer-rules.ts';
import { verifySyntheticEnvironment, approvals } from '../deploy/aws/staging-guard.mjs';
const anon = 'header.'+Buffer.from(JSON.stringify({role:'anon'})).toString('base64url')+'.synthetic';
const valid = Object.fromEntries(approvals.map(key=>[key,'false']));
Object.assign(valid,{MAJ_DEPLOYMENT_MODE:'isolated-synthetic',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:8000',MAJ_SUPABASE_INTERNAL_URL:'http://api-gw:8000',NEXT_PUBLIC_SUPABASE_ANON_KEY:anon});
test('server gateway override retains original browser cookie namespace',()=>{
 assert.deepEqual(serverSupabaseEndpoint('http://127.0.0.1:8000','http://api-gw:8000'),{url:'http://api-gw:8000',cookieName:'sb-127-auth-token'});
 assert.deepEqual(serverSupabaseEndpoint('https://project.supabase.co'),{url:'https://project.supabase.co',cookieName:'sb-project-auth-token'});
 for(const url of ['file:///etc/passwd','https://user:pass@example.com','https://example.com/private','https://example.com/?key=value']) assert.throws(()=>serverSupabaseEndpoint(url));
});
test('isolated startup requires all live flags false and no third-party secrets',()=>{
 assert.ok(verifySyntheticEnvironment(valid));
 for(const key of approvals){
   assert.throws(()=>verifySyntheticEnvironment({...valid,[key]:'true'}),/must explicitly be false/);
   const absent={...valid}; delete absent[key];assert.throws(()=>verifySyntheticEnvironment(absent));
 }
 for(const key of ['STEDI_PRODUCTION_API_KEY','STEDI_TEST_API_KEY','SUPABASE_SERVICE_ROLE_KEY','OPENAI_API_KEY','RESEND_API_KEY','AIRTABLE_TOKEN','NEXT_PUBLIC_MARKETPLACE_SUPABASE_URL']){
  assert.throws(()=>verifySyntheticEnvironment({...valid,[key]:'TEST_ONLY'}),/Unexpected/);
 }
 assert.throws(()=>verifySyntheticEnvironment({...valid,MAJ_DEPLOYMENT_MODE:'production'}));
 assert.throws(()=>verifySyntheticEnvironment({...valid,MAJ_SUPABASE_INTERNAL_URL:'https://remote.example.com'}));
 const serviceRole='header.'+Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url')+'.synthetic';
 assert.throws(()=>verifySyntheticEnvironment({...valid,NEXT_PUBLIC_SUPABASE_ANON_KEY:serviceRole}));
});
test('legacy narrative input always held and never considered reviewed payer evidence',()=>{
 for(const name of ['Aetna','Medicare','UnitedHealthcare','Unknown']){
   const r=evaluatePayerRules({payer:{name}});assert.equal(r.payerKey,'UNVERIFIED_PLAN');assert.ok(r.issues.some(x=>x.severity==='BLOCKER'));
 }
});
test('CloudFormation requires explicit spend acknowledgement; host and backups have protective defaults',()=>{
 const t=JSON.parse(readFileSync(new URL('../deploy/aws/staging.cfn.json',import.meta.url),'utf8'));
 assert.equal(t.Parameters.PaidResourceApproval.Default,undefined);
 assert.deepEqual(t.Parameters.PaidResourceApproval.AllowedValues,['APPROVED_PAID_SYNTHETIC_PILOT']);
 const r=t.Resources;
 assert.deepEqual(r.SecurityGroup.Properties.SecurityGroupIngress,[]);
 const lt=r.LaunchTemplate.Properties.LaunchTemplateData;
 assert.equal(lt.MetadataOptions.HttpTokens,'required');
 assert.equal(lt.MetadataOptions.HttpPutResponseHopLimit,1);
 assert.equal(lt.BlockDeviceMappings[0].Ebs.Encrypted,true);
 assert.equal(lt.BlockDeviceMappings[0].Ebs.VolumeSize,100);
 assert.equal(r.Backups.DeletionPolicy,'Retain');
 assert.equal(r.Backups.Properties.VersioningConfiguration.Status,'Enabled');
 assert.ok(Object.values(r.Backups.Properties.PublicAccessBlockConfiguration).every(Boolean));
 assert.ok(!JSON.stringify(r.InstanceRole).includes('s3:DeleteObject'));
 assert.ok(!JSON.stringify(r).includes('UserData'));
});
test('Compose overlay exposes only two loopback ports and never forwards the Postgres pooler',()=>{
 const text=readFileSync(new URL('../deploy/aws/compose.staging.yml',import.meta.url),'utf8');
 assert.match(text,/127\.0\.0\.1:8000:8000/);assert.match(text,/127\.0\.0\.1:3000:3000/);
 assert.match(text,/supavisor:\s*ports: !reset \[\]/);
 assert.match(text,/GOTRUE_DISABLE_SIGNUP: "true"/);
 assert.match(text,/read_only: true/);
 for(const key of approvals) assert.match(text,new RegExp(key+': "false"'));
 assert.ok(!text.includes('SERVICE_ROLE_KEY'));
});
