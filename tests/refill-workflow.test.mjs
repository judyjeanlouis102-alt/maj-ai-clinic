import test from 'node:test';
import assert from 'node:assert/strict';
import {createSampleRefill,initialRefills,transitionSampleRefill,permittedRefillTransition,samplePharmacies,validateRefillCreate,validateRefillTransition} from '../src/lib/refill-workflow.ts';
import {clinicalRefillApproval} from '../src/lib/clinical-refill.ts';
const now='2026-12-28T15:00:00Z',input={medicationId:'MED-004',pharmacy:samplePharmacies[0],source:'Encounter',reason:'Routine renewal request'};
test('a valid request joins the existing chart; invalid and duplicate requests fail',()=>{
 const base=initialRefills(),created=createSampleRefill(base,input,now);
 assert.equal(created.row.status,'Requested');assert.equal(created.row.medicationId,'MED-004');assert.equal(created.row.history.length,1);
 assert.ok(createSampleRefill(created.rows,input,now).error);
 for(const bad of [{medicationId:'unknown'},{pharmacy:'actual pharmacy'},{source:'unknown'},{reason:'unknown'}])assert.ok(createSampleRefill(base,{...input,...bad},now).error);
 assert.equal(base.length,2);
});
test('prescriber handoff requires start and every manual review check; history is immutable',()=>{
 const created=createSampleRefill(initialRefills(),input,now),id=created.row.id;
 assert.ok(transitionSampleRefill(created.rows,id,'Requested','Ready for prescriber handoff',true,'Clinician review complete',now).error);
 const started=transitionSampleRefill(created.rows,id,'Requested','In review',false,'Review started',now);
 assert.ok(transitionSampleRefill(started.rows,id,'In review','Ready for prescriber handoff',false,'Clinician review complete',now).error);
 const ready=transitionSampleRefill(started.rows,id,'In review','Ready for prescriber handoff',true,'Clinician review complete',now);
 assert.equal(ready.row.status,'Ready for prescriber handoff');assert.equal(ready.row.history.length,3);assert.equal(started.row.status,'In review');assert.ok(createSampleRefill(ready.rows,input,now).error);
 assert.ok(transitionSampleRefill(ready.rows,id,'In review','Not approved',true,'Not appropriate for renewal',now).error);
 const closed=transitionSampleRefill(ready.rows,id,'Ready for prescriber handoff','Closed',false,'Handoff closed in practice workflow',now);assert.equal(closed.row.status,'Closed');assert.ok(createSampleRefill(closed.rows,input,now).row);
});
test('follow-up, decline and withdrawal transitions work and do not transmit a prescription',()=>{
 const created=createSampleRefill(initialRefills(),input,now),id=created.row.id;
 const started=transitionSampleRefill(created.rows,id,'Requested','In review',false,'Review started',now);
 const followup=transitionSampleRefill(started.rows,id,'In review','Follow-up required',false,'Needs updated visit or monitoring',now);
 assert.equal(followup.row.status,'Follow-up required');assert.ok(createSampleRefill(followup.rows,input,now).error);
 const resumed=transitionSampleRefill(followup.rows,id,'Follow-up required','In review',false,'Review started',now);
 const rejected=transitionSampleRefill(resumed.rows,id,'In review','Not approved',false,'Not appropriate for renewal',now);
 assert.equal(rejected.row.status,'Not approved');
 assert.equal(permittedRefillTransition('Not approved','In review',true,'Clinician review complete'),false);
 assert.equal(permittedRefillTransition('Requested','Closed',false,'Request withdrawn'),true);
});
test('clinical refill gates are separately required and can never bypass clinical hosting approval',()=>{
 const env={MAJ_REFILL_ENABLE:'true',MAJ_REFILL_CLINIC_POLICY_REF:'sample-policy',MAJ_REFILL_MEDICATION_SOURCE_APPROVAL_REF:'sample-medications',MAJ_REFILL_PRESCRIBER_VERIFICATION_REF:'sample-prescriber'};
 assert.equal(clinicalRefillApproval({enabled:false},env),false);assert.equal(clinicalRefillApproval({enabled:true},env),true);
 for(const key of Object.keys(env))assert.equal(clinicalRefillApproval({enabled:true},{...env,[key]:''}),false);
});
test('server request and transition validation reject unknown and incomplete input',()=>{
 assert.ok(validateRefillCreate({source:'Encounter',reason:'Routine renewal request'}));assert.equal(validateRefillCreate({source:'random',reason:'Routine renewal request'}),null);
 const body={expected:'In review',to:'Ready for prescriber handoff',reason:'Clinician review complete',note:'Fictional review',checks:[true,true,true,true]};
 assert.ok(validateRefillTransition(body));
 for(const b of [{checks:[true,true,true,false]},{checks:[true,true,true,'true']},{note:''},{expected:'Requested'},{to:'Sent to pharmacy'},{reason:'Not appropriate for renewal'}])assert.equal(validateRefillTransition({...body,...b}),null);
});
