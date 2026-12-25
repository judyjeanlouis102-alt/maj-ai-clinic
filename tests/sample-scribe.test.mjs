import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSampleScribeNote,scribeEncounters} from '../src/lib/sample-scribe.ts';
test('sample SOAP note includes only selected source statements and remains unsigned',()=>{
 const visit=scribeEncounters[0];
 const result=buildSampleScribeNote(visit.id,visit.statements.map(item=>item.id));
 assert.equal(result.complete,true);
 assert.equal(result.sections.length,4);
 assert.match(result.text,/UNSIGNED SOAP DRAFT/);
 for(const item of visit.statements)assert.ok(result.text.includes(item.text));
 assert.deepEqual(result.missing,[]);
});
test('omitted or absent assessment and plan are not invented',()=>{
 const omitted=buildSampleScribeNote('SCR-001',['S1','O1']);
 assert.deepEqual(omitted.missing,['Assessment','Plan']);
 assert.equal(omitted.complete,false);
 assert.doesNotMatch(omitted.text,/continuing the existing care plan/);
 const incomplete=buildSampleScribeNote('SCR-003',['S1','O1']);
 assert.equal(incomplete.complete,false);
 assert.throws(()=>buildSampleScribeNote('SCR-003',['P1']));
 assert.throws(()=>buildSampleScribeNote('SCR-001',[]));
 assert.throws(()=>buildSampleScribeNote('OTHER',['S1']));
});
