import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfessionalClaim, moneyCents, verifyEnrollment, submitProfessionalClaim, retrieveClaimStatus, matchRemittance, retrieveRemittance } from '../src/lib/stedi-billing.ts';
import { listMarketplaceAppointments } from '../src/lib/marketplace-bridge.ts';
import { buildPrivateMeetingPlan } from '../src/lib/telehealth-workflow.ts';
const uid='11111111-1111-4111-8111-111111111111', tx='22222222-2222-4222-8222-222222222222';
const identity={stediProviderId:uid,npi:'1999999984',ein:'123456789'};
const addr={addressLine1:'Synthetic address',city:'Example',state:'IL',postalCode:'12345'};
const claimId='clm_01K6XFP3TZ8RA9X84963NMW40M',submissionId='sbm_01K6XFP3TZ8RA9X84963NMW40N';
const payload=()=>({purpose:'CHARGEABLE',authorization:{insuredAuthorizesAssignment:'NO',patientReleasesMedicalInfo:'YES',providerAcceptsAssignment:'ASSIGNED',providerSignature:'ON_FILE'},billing:{billingProvider:{address:addr,identifiers:{npi:identity.npi},name:{organization:'Synthetic Provider'}},taxId:{ein:identity.ein},patientControlNumber:'TESTPCN01',totalCharge:'100.00'},encounter:{primaryDiagnosisCode:'J0190'},insured:{address:addr,claimFilingIndicator:'COMMERCIAL_INSURANCE',dateOfBirth:'1990-01-01',memberId:'SYNTHETIC',name:{person:{firstName:'Sample',lastName:'Person'}},paymentResponsibilityLevelCode:'PRIMARY'},payer:{id:'AETNA'},serviceLines:[{datesOfService:{start:'2026-12-01'},diagnosisCodes:['J0190'],lineItemChargeAmount:'100.00',placeOfService:'11',procedureCode:{code:'99213'},units:'1'}],submitter:{name:{organization:'Synthetic Submitter'},contact:{phoneNumber:'5555551234'}}});
test('primary claim validation checks actual charges, identity and explicit units',()=>{
 assert.equal(validateProfessionalClaim(payload(),identity).billing.totalCharge,'100.00');
 const bad=payload();bad.billing.totalCharge='100.01';assert.throws(()=>validateProfessionalClaim(bad,identity),/total/);
 const missing=payload();delete missing.serviceLines[0].units;assert.throws(()=>validateProfessionalClaim(missing,identity),/units/);
 const other=payload();other.billing.taxId.ein='987654321';assert.throws(()=>validateProfessionalClaim(other,identity),/does not match/);
 const fakeDate=payload();fakeDate.serviceLines[0].datesOfService.start='2026-02-30';assert.throws(()=>validateProfessionalClaim(fakeDate,identity),/date/);
 const dependent=payload();dependent.patient={};assert.throws(()=>validateProfessionalClaim(dependent,identity),/Dependent/);
});
test('enrollment requires exact live provider, payer, and transaction',async()=>{
 const record={id:tx,status:'LIVE',provider:{id:uid,npi:identity.npi,taxId:identity.ein},payer:{stediPayerId:'AETNA'},transactions:{professionalClaimSubmission:{enroll:true}}};
 const actual=await verifyEnrollment('fake-test-only',identity,'AETNA','professionalClaimSubmission',async(url,opts)=>{
   assert.equal(new URL(url).hostname,'enrollments.us.stedi.com');assert.equal(new URL(url).searchParams.get('providerIds'),uid);assert.equal(opts.headers.Authorization,'fake-test-only');return Response.json({items:[record]});
 });
 assert.equal(actual.verified,true);
 for(const mismatch of [{...record,status:'SUBMITTED'},{...record,payer:{stediPayerId:'OTHER'}},{...record,provider:{...record.provider,taxId:'000000000'}},{...record,transactions:{claimPayment:{enroll:true}}}]){
  assert.equal((await verifyEnrollment('fake-test-only',identity,'AETNA','professionalClaimSubmission',async()=>Response.json({items:[mismatch]}))).verified,false);
 }
});
test('claim submission uses documented endpoint and persistent idempotency key; rejects malformed receipts',async()=>{
 const receipt=await submitProfessionalClaim('fake-test-only',payload(),identity,uid,async(url,opts)=>{
  assert.equal(url,'https://claims.us.stedi.com/2025-03-07/professional-claim-submissions');assert.equal(opts.headers['Idempotency-Key'],uid);assert.deepEqual(JSON.parse(opts.body),payload());return Response.json({claimId,submissionId},{status:201});
 });
 assert.equal(receipt.status,'RECEIVED_BY_CLEARINGHOUSE');
 await assert.rejects(submitProfessionalClaim('fake-test-only',payload(),identity,uid,async()=>Response.json({ok:true})),/receipt/);
 await assert.rejects(submitProfessionalClaim('fake-test-only',payload(),identity,uid,async()=>new Response('sensitive raw error',{status:500})),/Clearinghouse HTTP 500/);
});
test('status is vendor data, checks control and payer; no patient identity returned',async()=>{
 const data={id:claimId,patientControlNumber:'TESTPCN01',stediPayerId:'AETNA',status:'PROCESSED',statusReportedBy:'PAYER',totalClaimChargeAmount:'100.00',totalClaimPaidAmount:'0.00',patientName:{firstName:'synthetic'}};
 const result=await retrieveClaimStatus('fake-test-only',claimId,'TESTPCN01','AETNA',async()=>Response.json(data));
 assert.equal(result.status,'PROCESSED');assert.equal(result.reportedPaidCents,0);assert.equal(result.patientName,undefined);
 await assert.rejects(retrieveClaimStatus('fake-test-only',claimId,'DIFFERENT','AETNA',async()=>Response.json(data)),/identity mismatch/);
});
const era=()=>({meta:{applicationMode:'production',transactionId:tx},transactions:[{detailInfo:[{paymentInfo:[{claimPaymentInfo:{patientControlNumber:'OTHER',totalClaimChargeAmount:'100.00',claimPaymentAmount:'50'}},{claimPaymentInfo:{patientControlNumber:'TESTPCN01',totalClaimChargeAmount:'100.00',claimPaymentAmount:'80.00',patientResponsibilityAmount:'20',claimStatusCode:'1'}}]}]}]});
test('ERA matches exact PCN and charge; never marks bank settlement',async()=>{
 const result=await retrieveRemittance('fake-test-only',tx,'TESTPCN01',10000,async(url)=>{assert.ok(url.endsWith('/'+tx+'/835'));return Response.json(era());});
 assert.equal(result.paidCents,8000);assert.equal(result.verifiedBankReceipt,false);
 assert.equal(moneyCents('-12.01'),-1201);
 assert.throws(()=>matchRemittance(era(),tx,'TESTPCN01',10000,'test'),/mode/);
 assert.throws(()=>matchRemittance(era(),tx,'TESTPCN01',9999,'production'),/mismatch/);
 const duplicate=era();duplicate.transactions[0].detailInfo[0].paymentInfo.push(duplicate.transactions[0].detailInfo[0].paymentInfo[1]);
 assert.throws(()=>matchRemittance(duplicate,tx,'TESTPCN01',10000,'production'),/exactly one/);
});
test('marketplace read-only bridge strips patient identity and visit reason; private meeting plan',async()=>{
 const result=await listMarketplaceAppointments('synthetic-token',async(url,opts)=>{
   assert.equal(url,'https://www.majcareconnect.com/api/appointments/provider-list');assert.equal(opts.headers.Authorization,'Bearer synthetic-token');assert.equal(opts.redirect,'error');
   return Response.json({appointments:[{id:uid,status:'confirmed',appointment_type:'Telehealth',preferred_date:'2026-12-29',preferred_time:'10:00',lead_fee_paid:true,payment_status:'paid',patient_name:'Synthetic',patient_email:'example@example.invalid',reason_for_visit:'Synthetic diagnosis'}]});
 });
 assert.equal(result.length,1);assert.equal(result[0].paymentVerified,true);assert.equal(result[0].patient_name,undefined);assert.equal(result[0].reason_for_visit,undefined);
 const plan=buildPrivateMeetingPlan(result[0],'2026-12-29T10:00:00-05:00',30);
 assert.equal(plan.start_time,'2026-12-29T15:00:00.000Z');assert.equal(plan.settings.waiting_room,true);assert.equal(plan.settings.auto_recording,'none');assert.equal(plan.topic,'MAJ secure visit');
 assert.throws(()=>buildPrivateMeetingPlan({...result[0],status:'pending'},'2026-12-29T10:00:00-05:00',30),/confirmed/);
 assert.throws(()=>buildPrivateMeetingPlan(result[0],'2026-12-29T10:00:00',30),/time zone/);
});
test('invalid nested elements, numeric codes and units cannot pass claim validation',()=>{
 for(const mutate of [p=>p.serviceLines=[null],p=>p.serviceLines[0].procedureCode.code=99213,p=>p.serviceLines[0].units=1,p=>p.otherInsured={},p=>p.billing.billingProvider=null,p=>p.serviceLines[0].datesOfService=null]){
  const p=payload();mutate(p);assert.throws(()=>validateProfessionalClaim(p,identity));
 }
});
test('malformed vendor receipts are rejected; credentialed transport does not follow redirects',async()=>{
 for(const value of [null,[],{claimId,submissionId,errors:"unexpected"},{claimId:123,submissionId}]){
  await assert.rejects(submitProfessionalClaim('fake-test-only',payload(),identity,uid,async(_url,opts)=>{assert.equal(opts.redirect,'error');return Response.json(value);}));
 }
});
test('invalid enrollment rows and marketplace records do not establish identity',async()=>{
 assert.equal((await verifyEnrollment('fake-test-only',identity,'AETNA','professionalClaimSubmission',async()=>Response.json({items:[null,{},42]}))).verified,false);
 const result=await listMarketplaceAppointments('test',async()=>Response.json({appointments:[null,{}, {id:5},{id:uid,status:'confirmed',lead_fee_paid:true,payment_status:'unpaid'}]}));
 assert.equal(result.length,1);assert.equal(result[0].paymentVerified,false);
});
