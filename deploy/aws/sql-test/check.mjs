import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';

// Real ephemeral Postgres WASM SQL engine, NOT an authenticated Supabase server.
const db = new PGlite();
const u='11111111-1111-4111-8111-111111111111', v='22222222-2222-4222-8222-222222222222';
const ca='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', cb='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const claim='cccccccc-cccc-4ccc-8ccc-cccccccccccc', profile='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const tx='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', provider1='11111111-aaaa-4aaa-8aaa-111111111111',provider2='22222222-bbbb-4bbb-8bbb-222222222222';
const digest='a'.repeat(64);
const schema = ['billing-workflow.sql','marketplace-link.sql','payer-rules-workflow.sql','live-eligibility-workflow.sql','aws-tenant-integrity.sql'];
before(async()=>{
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);');
  for(const file of schema) await db.exec(await readFile(new URL('../../../schema/'+file,import.meta.url),'utf8'));
  await db.query('insert into auth.users(id) values ($1),($2)',[u,v]);
  await db.query("insert into public.maj_billing_clinics(id,name,stedi_provider_id,npi,ein) values ($1,'Synthetic A',$2,'1111111111','111111111'),($3,'Synthetic B',$4,'2222222222','222222222')",[ca,provider1,cb,provider2]);
  await db.query("insert into public.maj_billing_claims(id,clinic_id,created_by,control_number,payer_id,payload,charge_cents) values($1,$2,$3,'PCN-SYNTHETIC','PAYER-SYNTHETIC','{}',1000)",[claim,ca,u]);
  await db.query("insert into public.maj_rule_profiles(id,clinic_id,pack,approved_by) values ($1,$2,'{\"mode\":\"reviewed\"}',$3)",[profile,cb,v]);
});
after(async()=>db.close());
test('all nine schema tables are RLS-enabled, with no direct client grants',async()=>{
 const rows=(await db.query("select relname,relrowsecurity from pg_class join pg_namespace on pg_namespace.oid=relnamespace where nspname='public' and relkind='r' and relname like 'maj_%'")).rows;
 assert.equal(rows.length,9);
 assert.ok(rows.every(r=>r.relrowsecurity));
 for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   try { for(const t of rows) await assert.rejects(db.query('select * from public.'+t.relname),/permission denied/); }
   finally {await db.exec('reset role');}
 }
});
test('authorized service role sees ledger and cannot write cross-clinic references',async()=>{
 await db.exec('set role service_role');
 try {
   assert.equal((await db.query('select count(*)::int as n from public.maj_billing_claims')).rows[0].n,1);
   await assert.rejects(db.query("insert into public.maj_billing_remittances(clinic_id,claim_id,transaction_id,paid_cents,recorded_by) values($1,$2,$3,10,$4)",[cb,claim,tx,v]),/foreign key constraint/);
   await assert.rejects(db.query("insert into public.maj_billing_audit(clinic_id,actor_id,claim_id,event) values($1,$2,$3,'SYNTHETIC')",[cb,v,claim]),/foreign key constraint/);
   await assert.rejects(db.query("insert into public.maj_rule_claim_evidence(clinic_id,claim_id,profile_id,payload_digest,evidence,approved_by) values($1,$2,$3,$4,'{\"mode\":\"reviewed\"}',$5)",[cb,claim,profile,digest,v]),/foreign key constraint/);
   await assert.rejects(db.query("insert into public.maj_billing_eligibility_checks(clinic_id,claim_id,payload_digest,service_date,state,requested_by) values($1,$2,$3,'2026-12-01','REQUESTING',$4)",[cb,claim,digest,v]),/foreign key constraint/);
 } finally {await db.exec('reset role');}
});
test('same-clinic eligibility can be reserved once only; remittances suppress duplicates and forbid fake banking confirmation',async()=>{
 await db.exec('set role service_role');
 try{
   const elig="insert into public.maj_billing_eligibility_checks(clinic_id,claim_id,payload_digest,service_date,state,requested_by) values($1,$2,$3,'2026-12-01','REQUESTING',$4)";
   const args=[ca,claim,digest,u];
   await db.query(elig,args);
   await assert.rejects(db.query(elig,args),/duplicate key/);
   const rem="insert into public.maj_billing_remittances(clinic_id,claim_id,transaction_id,paid_cents,recorded_by) values($1,$2,$3,500,$4)";
   await db.query(rem,[ca,claim,tx,u]);
   await assert.rejects(db.query(rem,[ca,claim,tx,u]),/duplicate key/);
   await assert.rejects(db.query("update public.maj_billing_remittances set bank_receipt_verified=true where claim_id=$1",[claim]),/check constraint/);
 } finally{await db.exec('reset role');}
});
test('claim cannot be approved by its creator',async()=>{
 await db.exec('set role service_role');
 try { await assert.rejects(db.query("update public.maj_billing_claims set approved_by=$1 where id=$2",[u,claim]),/check constraint/);}
 finally {await db.exec('reset role');}
});
test('synthetic database archive restores the same record and RLS state',async()=>{
 const archive=await db.dumpDataDir("gzip");
 assert.ok(archive.size>0);
 const restored=new PGlite({loadDataDir:archive});
 try {
   const rows=(await restored.query("select control_number, charge_cents::int from public.maj_billing_claims")).rows;
   assert.deepEqual(rows,[{control_number:"PCN-SYNTHETIC",charge_cents:1000}]);
   const r=(await restored.query("select relrowsecurity from pg_class where relname='maj_billing_claims'")).rows;
   assert.equal(r[0].relrowsecurity,true);
   await restored.exec("set role anon");
   await assert.rejects(restored.query("select * from public.maj_billing_claims"),/permission denied/);
 } finally { await restored.close(); }
});
