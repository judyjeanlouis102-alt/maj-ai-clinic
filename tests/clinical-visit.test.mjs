import test from 'node:test';
import assert from 'node:assert/strict';
import {clinicalVisitApproval,verifiedDoxyRoom,permittedVisitTransition} from '../src/lib/clinical-visit.ts';
import {clinicalScribeApproval} from '../src/lib/clinical-scribe.ts';
const env={MAJ_VISIT_ENABLE:'true',MAJ_VISIT_VENDOR:'doxy-me',MAJ_VISIT_VIDEO_APPROVAL_REF:'test-video',MAJ_VISIT_IDENTITY_CONSENT_POLICY_REF:'test-consent',MAJ_VISIT_INVITATION_POLICY_REF:'test-invite',MAJ_VISIT_BILLING_HANDOFF_ENABLE:'true',MAJ_VISIT_BILLING_REVIEW_POLICY_REF:'test-review'};
test('video and billing handoff cannot bypass approved clinical host and vendor approval',()=>{
 assert.deepEqual(clinicalVisitApproval({enabled:false},env),{enabled:false,billing:false});
 assert.deepEqual(clinicalVisitApproval({enabled:true},env),{enabled:true,billing:true});
 for(const key of ['MAJ_VISIT_ENABLE','MAJ_VISIT_VENDOR','MAJ_VISIT_VIDEO_APPROVAL_REF','MAJ_VISIT_IDENTITY_CONSENT_POLICY_REF','MAJ_VISIT_INVITATION_POLICY_REF'])assert.equal(clinicalVisitApproval({enabled:true},{...env,[key]:''}).enabled,false);
 assert.deepEqual(clinicalVisitApproval({enabled:true},{...env,MAJ_VISIT_BILLING_REVIEW_POLICY_REF:''}),{enabled:true,billing:false});
 assert.equal(clinicalVisitApproval(clinicalScribeApproval({VERCEL:'1'}),env).enabled,false);
});
test('only exact approved Doxy personal room URL shape is accepted; no patient params or arbitrary external links',()=>{
 assert.equal(verifiedDoxyRoom('https://doxy.me/FictionalRoom'), 'https://doxy.me/FictionalRoom');
 for(const url of ['https://doxy.me.evil.invalid/Room','https://doxy.me@evil.invalid/Room','https://doxy.me/Room?patient=123','https://doxy.me/Room#id','https://doxy.me/v2/sign-in','https://doxy.me/pricing','http://doxy.me/Room','https://doxy.me:444/Room','https://doxy.me/%52oom','https://doxy.me/../Room','https://doxy.me/Room/'])assert.equal(verifiedDoxyRoom(url),null,url);
});
test('provider-reported visit transitions require verification and completion in order',()=>{
 assert.equal(permittedVisitTransition('not_started','start',false),false);
 assert.equal(permittedVisitTransition('not_started','start',true),true);
 assert.equal(permittedVisitTransition('not_started','complete'),false);
 assert.equal(permittedVisitTransition('clinician_started','complete'),true);
 assert.equal(permittedVisitTransition('clinician_completed','start',true),false);
});
