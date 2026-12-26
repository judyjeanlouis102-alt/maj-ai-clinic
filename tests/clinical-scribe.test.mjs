import {validateNote} from "../src/lib/clinical-note.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {clinicalScribeApproval,approvedScribeRequest,boundedBody,audioExtension,transcribeRecording} from '../src/lib/clinical-scribe.ts';
const env={MAJ_DEPLOYMENT_MODE:'approved-clinical-scribe',MAJ_SCRIBE_ENABLE:'true',MAJ_SCRIBE_APPROVED_ORIGIN:'https://clinical.invalid',MAJ_SCRIBE_APPROVAL_EXPIRES_AT:'2099-01-01T00:00:00Z',MAJ_SCRIBE_HOSTING_BAA_REF:'test-hosting',MAJ_SCRIBE_DATABASE_APPROVAL_REF:'test-database',MAJ_SCRIBE_SECURITY_ACCEPTANCE_REF:'test-security',MAJ_SCRIBE_CLINIC_APPROVAL_REF:'test-clinic',NEXT_PUBLIC_SUPABASE_URL:'https://db.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic',MAJ_SCRIBE_DATABASE_SERVICE_KEY:'synthetic',MAJ_SCRIBE_DICTATION_ENABLE:'true',MAJ_SCRIBE_TRANSCRIPTION_BAA_REF:'test-transcription',MAJ_SCRIBE_TRANSCRIPTION_RETENTION_REF:'test-retention',MAJ_SCRIBE_TRANSCRIPTION_MODEL_APPROVAL_REF:'test-model',MAJ_SCRIBE_TRANSCRIPTION_MODEL:'gpt-transcribe',MAJ_SCRIBE_TRANSCRIPTION_API_KEY:'synthetic-key',MAJ_SCRIBE_TRANSCRIPTION_PROJECT:'synthetic-project'};
test('real documentation and dictation are separately fail-closed',()=>{
 assert.equal(clinicalScribeApproval({}).enabled,false);
 assert.equal(clinicalScribeApproval(env).enabled,true);
 assert.equal(clinicalScribeApproval(env).dictation,true);
 for(const patch of [{VERCEL:'1'},{NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY:'1'},{MAJ_DEPLOYMENT_MODE:'isolated-synthetic'},{MAJ_SCRIBE_APPROVED_ORIGIN:'http://clinical.invalid'},{MAJ_SCRIBE_APPROVED_ORIGIN:'https://www.majclinic.com'},{MAJ_SCRIBE_APPROVAL_EXPIRES_AT:'2000-01-01'},{MAJ_SCRIBE_HOSTING_BAA_REF:''},{MAJ_SCRIBE_DATABASE_APPROVAL_REF:''},{MAJ_SCRIBE_DATABASE_SERVICE_KEY:''}])assert.equal(clinicalScribeApproval({...env,...patch}).enabled,false);
 for(const key of ['MAJ_SCRIBE_TRANSCRIPTION_BAA_REF','MAJ_SCRIBE_TRANSCRIPTION_RETENTION_REF','MAJ_SCRIBE_TRANSCRIPTION_MODEL_APPROVAL_REF','MAJ_SCRIBE_TRANSCRIPTION_API_KEY','MAJ_SCRIBE_TRANSCRIPTION_PROJECT']){
  const a=clinicalScribeApproval({...env,[key]:''});assert.equal(a.enabled,true);assert.equal(a.dictation,false);
 }
});
test('canonical TLS host and origin required',()=>{
 const a=clinicalScribeApproval(env);const h=new Headers({host:'clinical.invalid','x-forwarded-proto':'https',origin:'https://clinical.invalid'});
 assert.equal(approvedScribeRequest(h,a,true),true);
 h.set('origin','https://other.invalid');assert.equal(approvedScribeRequest(h,a,true),false);
 h.set('origin','https://clinical.invalid');h.set('x-forwarded-proto','http');assert.equal(approvedScribeRequest(h,a,true),false);
 h.set('x-forwarded-proto','https');h.set('host','www.majclinic.com');assert.equal(approvedScribeRequest(h,a,true),false);
});
test('notes require complete clinician-supplied sections and have bounded length',()=>{
 const note={subjective:' Synthetic report ',objective:'Not documented',assessment:'Not documented',plan:'Not documented'};
 assert.equal(validateNote(note).subjective,'Synthetic report');
 assert.equal(validateNote({...note,plan:''}),null);
 assert.equal(validateNote({...note,plan:'x'.repeat(12001)}),null);
 assert.equal(validateNote({...note,extra:'x'}),null);
});
test('streamed request body is bounded even without content length',async()=>{
 const r=new Request('http://localhost',{method:'POST',body:'abc'});assert.equal(new TextDecoder().decode(await boundedBody(r,3)),'abc');
 await assert.rejects(boundedBody(new Request('http://localhost',{method:'POST',body:'abcd'}),3));
});
test('audio validation and exact provider interaction using simulated transport only',async()=>{
 const data=new Uint8Array(64);data.set([0x1a,0x45,0xdf,0xa3]);
 assert.equal(audioExtension('audio/webm;codecs=opus',data),'webm');assert.equal(audioExtension('text/plain',data),null);assert.equal(audioExtension('audio/webm',new Uint8Array(64)),null);
 let called=0;
 const send=async(url,options)=>{called++;assert.equal(url,'https://api.openai.com/v1/audio/transcriptions');assert.equal(options.headers.Authorization,'Bearer synthetic-key');assert.equal(options.headers['OpenAI-Project'],'synthetic-project');assert.equal(options.body.get('model'),'gpt-transcribe');assert.equal(options.body.get('file').name,'dictation.webm');assert.equal(options.redirect,'error');return Response.json({text:' Synthetic dictation. '});};
 assert.equal(await transcribeRecording(data,'audio/webm',env,send),'Synthetic dictation.');
 await assert.rejects(transcribeRecording(data,'audio/webm',{...env,MAJ_SCRIBE_DICTATION_ENABLE:'false'},send));
 assert.equal(called,1);
});
test('on-device clinical recognition requires independent approval and never enables on public hosting',()=>{
 const local={...env,MAJ_SCRIBE_LOCAL_DICTATION_ENABLE:'true',MAJ_SCRIBE_LOCAL_DEVICE_APPROVAL_REF:'test-device',MAJ_SCRIBE_LOCAL_PRIVACY_APPROVAL_REF:'test-privacy',MAJ_SCRIBE_DICTATION_ENABLE:'false'};
 assert.equal(clinicalScribeApproval(local).localDictation,true);
 assert.equal(clinicalScribeApproval(local).dictation,false);
 assert.equal(clinicalScribeApproval({...local,MAJ_SCRIBE_LOCAL_DEVICE_APPROVAL_REF:''}).localDictation,false);
 assert.equal(clinicalScribeApproval({...local,VERCEL:'1'}).localDictation,false);
});
