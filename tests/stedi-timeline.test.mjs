import test from 'node:test';
import assert from 'node:assert/strict';
import {retrieveClaimTimeline} from '../src/lib/stedi-billing.ts';
const expected={claimId:'clm_01K6XFP3TZ8RA9X84963NMW40N',submissionId:'sbm_01K6XFP3TZ8RA9X84963NMW41P',controlNumber:'TESTPCN01',payerId:'ABCDE',chargeCents:25000};
const submission={professionalClaimSubmission:{id:expected.submissionId,patientControlNumber:expected.controlNumber,stediPayerId:expected.payerId,totalClaimChargeAmount:'250.00',processedAt:'2026-01-07T15:12:45Z',patientName:{firstName:'Synthetic'}}};
const ack={claimAcknowledgment:{id:'ack_01K6XFP3TZ8RA9X84963NMW42Q',processedAt:'2026-01-08T09:30:00Z',reportedBy:'PAYER',status:'ACCEPTED',sourceName:'Synthetic payer'}};
const pay={claimPaymentInformation:{id:'clp_01K6XFP3TZ8RA9X84963NMW43R',processedAt:'2026-01-16T10:00:00Z',totalClaimChargeAmount:'250.00',claimPaymentAmount:'200.00',patientResponsibilityAmount:'50.00',statusCode:'PROCESSED_AS_PRIMARY',checkOrEftTraceNumber:'SYNTHETIC'}};
test('uses documented read-only lifecycle endpoint, correlates exact submission and follows page tokens without exposing identity',async()=>{
 let pages=0;
 const result=await retrieveClaimTimeline('fake-production-key',expected,async(url,opts)=>{
  const parsed=new URL(url);assert.equal(parsed.origin,'https://claims.us.stedi.com');assert.equal(parsed.pathname,'/2025-03-07/claims/'+expected.claimId+'/timeline');
  assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'fake-production-key');
  pages++;
  if(pages===1)return Response.json({items:[pay,ack],nextPageToken:'next'});
  assert.equal(parsed.searchParams.get('pageToken'),'next');
  return Response.json({items:[submission]});
 });
 assert.equal(pages,2);assert.equal(result.events.length,3);assert.equal(result.events[0].paidCents,20000);assert.equal(result.events[0].bankReceiptVerified,false);assert.equal(result.events[1].reportedBy,'PAYER');
 assert.doesNotMatch(JSON.stringify(result),/patientName|Synthetic|checkOrEftTraceNumber|TESTPCN01/);
});
test('blocks mismatched submission, duplicate event, extra submission and payment amount mismatch',async()=>{
 const bads=[
  [ack], [submission,submission], [ack,ack,submission],
  [{professionalClaimSubmission:{...submission.professionalClaimSubmission,patientControlNumber:'OTHER'}}],
  [{professionalClaimSubmission:{...submission.professionalClaimSubmission,stediPayerId:'OTHER'}}],
  [{professionalClaimSubmission:{...submission.professionalClaimSubmission,id:'sbm_01K6XFP3TZ8RA9X84963NMW40N'}},submission],
  [{claimPaymentInformation:{...pay.claimPaymentInformation,totalClaimChargeAmount:'251.00'}},submission],
  [{claimAcknowledgment:{...ack.claimAcknowledgment,status:'MANUFACTURED'}},submission],
 ];
 for(const items of bads)await assert.rejects(retrieveClaimTimeline('fake-production-key',expected,async()=>Response.json({items})));
});
test('no test key, invalid claim identifier, repeated cursor, unbounded pagination or redirects',async()=>{
 const noFetch=async()=>{throw new Error('unexpected request');};
 await assert.rejects(retrieveClaimTimeline('test_synthetic',expected,noFetch),/production clearinghouse/);
 await assert.rejects(retrieveClaimTimeline('fake-production-key',{...expected,claimId:'other'},noFetch),/Exact claim/);
 await assert.rejects(retrieveClaimTimeline('fake-production-key',expected,async()=>Response.json({items:[],nextPageToken:'same'})),/cursor/);
 let pages=0;
 await assert.rejects(retrieveClaimTimeline('fake-production-key',expected,async()=>Response.json({items:[],nextPageToken:String(++pages)})),/limit/);
 assert.equal(pages,5);
});
