import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import test,{before,after} from 'node:test';
const db=new PGlite();
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
const c='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',d='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',e='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',f='ffffffff-ffff-4fff-8fff-ffffffffffff',r='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const note={subjective:'Fictional report',objective:'Not documented',assessment:'Not documented',plan:'Not documented'};
before(async()=>{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key);');
 await db.exec(await readFile(new URL('../../../schema/clinical-scribe-preparation.sql',import.meta.url),'utf8'));
 await db.query('insert into auth.users values ($1),($2)',[a,b]);
 await db.query('insert into maj_scribe_private.maj_scribe_members values ($1,$2,true),($3,$4,true)',[c,a,d,b]);
 await db.query("insert into maj_scribe_private.maj_scribe_encounters(id,clinic_id,actor_id,patient_label,encounter_at,active) values($1,$2,$3,'Synthetic A',now(),true),($4,$5,$6,'Synthetic B',now(),true)",[e,c,a,f,d,b]);
});
after(()=>db.close());
test('direct roles cannot read raw tables or call private functions; public RPC restricted',async()=>{
 for(const role of ['anon','authenticated','service_role']){
  await db.exec('set role '+role);
  try{
   await assert.rejects(db.query('select * from maj_scribe_private.maj_scribe_notes'),/permission denied/);
   if(role!=='service_role')await assert.rejects(db.query('select * from public.maj_scribe_list($1)',[a]),/permission denied/);
  }finally{await db.exec('reset role');}
 }
});
test('assigned clinician can save and read one idempotent unsigned note; cross-clinic denied',async()=>{
 await db.exec('set role service_role');
 try{
  assert.deepEqual((await db.query('select id from public.maj_scribe_list($1)',[a])).rows,[{id:e}]);
  await assert.rejects(db.query('select * from public.maj_scribe_history($1,$2)',[a,f]),/Not authorized/);
  await assert.rejects(db.query('select public.maj_scribe_save($1,$2,$3,$4)',[a,f,note,r]),/Not authorized/);
  const x=(await db.query('select public.maj_scribe_save($1,$2,$3,$4) as id',[a,e,note,r])).rows[0].id;
  const y=(await db.query('select public.maj_scribe_save($1,$2,$3,$4) as id',[a,e,note,r])).rows[0].id;
  assert.equal(x,y);
  const result=(await db.query('select * from public.maj_scribe_history($1,$2)',[a,e])).rows;assert.equal(result.length,1);assert.equal(result[0].status,'reviewed_unsigned');
  await assert.rejects(db.query('select public.maj_scribe_save($1,$2,$3,$4)',[a,e,{...note,plan:''},r]),/Invalid note/);
  await assert.rejects(db.query('select public.maj_scribe_dictation_event($1,$2)',[a,f]),/Not authorized/);
  for(let i=0;i<12;i++)await db.query('select public.maj_scribe_dictation_event($1,$2)',[a,e]);
  await assert.rejects(db.query('select public.maj_scribe_dictation_event($1,$2)',[a,e]),/Dictation limit/);
 }finally{await db.exec('reset role');}
 assert.equal((await db.query("select count(*)::int as n from maj_scribe_private.maj_scribe_events where event='note_saved'")).rows[0].n,1);
});
test('inactive membership blocks existing sessions from assigned encounter',async()=>{
 await db.query('update maj_scribe_private.maj_scribe_members set active=false where actor_id=$1',[a]);
 await db.exec('set role service_role');
 try{
  assert.equal((await db.query('select public.maj_scribe_check($1,$2) as ok',[a,e])).rows[0].ok,false);
  assert.equal((await db.query('select * from public.maj_scribe_list($1)',[a])).rows.length,0);
  await assert.rejects(db.query('select * from public.maj_scribe_history($1,$2)',[a,e]),/Not authorized/);
 }finally{await db.exec('reset role');}
});
