import test from 'node:test';
import assert from 'node:assert/strict';
import {formatPracticeDictation,missingVoiceSections,practiceNoteText,practiceScript,readSpeechResults,speechErrorMessage,emptyVoiceNote,MAX_TRANSCRIPT} from '../src/lib/practice-dictation.ts';

test('dictated section markers generate four unsigned sections with exact fictional facts',()=>{
 const {note,unassigned}=formatPracticeDictation(practiceScript,'All sections');
 assert.equal(unassigned,'');
 assert.equal(note.Subjective,'Fictional patient reports a mild headache since yesterday.');
 assert.equal(note.Objective,'Recorded temperature is 98.6 degrees Fahrenheit.');
 assert.equal(note.Assessment,'Clinician documents headache without a new diagnosis.');
 assert.equal(note.Plan,'Clinician documents follow-up next week.');
 assert.deepEqual(missingVoiceSections(note),[]);
 assert.match(practiceNoteText(note),/FICTIONAL PRACTICE — UNSIGNED SOAP NOTE/);
});
test('spoken markers work without automatic punctuation or capitalization',()=>{
 const r=formatPracticeDictation('subjective section fictional report objective section recorded temperature 98 assessment section no diagnosis recorded plan section return next week','All sections');
 assert.deepEqual(r.note,{Subjective:'fictional report',Objective:'recorded temperature 98',Assessment:'no diagnosis recorded',Plan:'return next week'});
 assert.equal(r.unassigned,'');
});
test('typed headings preserve documented punctuation and repeated headings',()=>{
 const r=formatPracticeDictation('Subjective: fictional cough. Objective: recorded HR 70.\nSubjective: no new concerns.\nPlan: follow-up recorded.', 'All sections');
 assert.equal(r.note.Subjective,'fictional cough.\nno new concerns.');
 assert.equal(r.note.Objective,'recorded HR 70.');
 assert.equal(r.note.Plan,'follow-up recorded.');
 assert.deepEqual(missingVoiceSections(r.note),['Assessment']);
 assert.match(practiceNoteText(r.note),/ASSESSMENT\nNot documented/);
});
test('unstructured dictation is not turned into invented findings, diagnoses or plans',()=>{
 const source='Fictional patient reports cough. No documented plan.';
 const r=formatPracticeDictation(source,'All sections');
 assert.deepEqual(r.note,emptyVoiceNote());
 assert.equal(r.unassigned,source);
 const explicit=formatPracticeDictation(source,'Subjective');
 assert.equal(explicit.note.Subjective,source);
 assert.deepEqual(missingVoiceSections(explicit.note),['Objective','Assessment','Plan']);
 assert.equal(explicit.unassigned,'');
 assert.match(practiceNoteText(r.note,r.unassigned),/UNASSIGNED — REVIEW REQUIRED/);
});
test('unassigned prefix is retained and long/empty/invalid input is rejected',()=>{
 const r=formatPracticeDictation('fictional stray words Subjective section no symptoms','All sections');
 assert.equal(r.unassigned,'fictional stray words');
 assert.equal(r.note.Subjective,'no symptoms');
 assert.throws(()=>formatPracticeDictation('  ','All sections'));
 assert.throws(()=>formatPracticeDictation('x'.repeat(MAX_TRANSCRIPT+1),'Subjective'));
 assert.throws(()=>formatPracticeDictation('text','Bad target'));
});
test('recognition snapshots retain finalized words and avoid duplicate interim text',()=>{
 const result=(text,isFinal)=>({isFinal,0:{transcript:text}});
 const first=readSpeechResults({resultIndex:0,results:[result('subjective section',true),result('fictional cou',false)]});
 const next=readSpeechResults({resultIndex:1,results:[result('subjective section',true),result('fictional cough',true),result('objective section',false)]});
 assert.deepEqual(first,{final:'subjective section',interim:'fictional cou'});
 assert.deepEqual(next,{final:'subjective section fictional cough',interim:'objective section'});
 assert.equal(readSpeechResults({resultIndex:2,results:[result('subjective section',true),result('fictional cough',true)]}).final,'subjective section fictional cough');
});
test('microphone and browser errors produce useful non-sensitive guidance',()=>{
 assert.match(speechErrorMessage('not-allowed'),/Microphone/);
 assert.match(speechErrorMessage('network'),/connection/);
 assert.match(speechErrorMessage('audio-capture'),/microphone/);
 assert.match(speechErrorMessage('unknown'),/Try again/);
});

import {appendedPracticeSource,mergePracticeDraft,appendDictationSegment,organizePracticeNarrative,suggestNarrativeSection,documentationProgress,formattedPracticeExport,getPracticeTemplate} from '../src/lib/practice-dictation.ts';
test('guided multi-section dictation preserves prior recording chunks and section intent',()=>{
 const a=appendDictationSegment('','fictional patient reports cough','Subjective');
 const b=appendDictationSegment(a.text,'recorded temperature 98.6','Objective');
 const c=appendDictationSegment(b.text,'fictional follow-up documented','Plan');
 const r=organizePracticeNarrative(c.text);
 assert.equal(r.note.Subjective,'fictional patient reports cough');
 assert.equal(r.note.Objective,'recorded temperature 98.6');
 assert.equal(r.note.Plan,'fictional follow-up documented');
 assert.deepEqual(missingVoiceSections(r.note),['Assessment']);
 assert.equal(appendDictationSegment(c.text,'','Plan').text,c.text);
 assert.equal(appendDictationSegment('x'.repeat(MAX_TRANSCRIPT-5),'new words','Plan').limited,true);
});
test('natural speech is conservatively suggested without rewriting words or inventing data',()=>{
 const source='Fictional patient reports cough. Patient denies fever. Recorded temperature is 98.6 degrees. Clinician assesses cough. Clinician plans follow-up next week. Unclear detail.';
 const r=organizePracticeNarrative(source);
 assert.equal(r.note.Subjective,'Fictional patient reports cough.\nPatient denies fever.');
 assert.equal(r.note.Objective,'Recorded temperature is 98.6 degrees.');
 assert.equal(r.note.Assessment,'Clinician assesses cough.');
 assert.equal(r.note.Plan,'Clinician plans follow-up next week.');
 assert.equal(r.unassigned,'Unclear detail.');
 assert.equal(r.suggestions.length,5);
 assert.deepEqual(organizePracticeNarrative(source,false).note,emptyVoiceNote());
 assert.equal(suggestNarrativeSection('Patient reports concerns and clinician recommends further evaluation.'),null);
 assert.equal(suggestNarrativeSection('No diagnosis documented.'),null);
});
test('template prompts and exports never inject undocumented findings or claim a signature',()=>{
 const template=getPracticeTemplate('neurology');assert.equal(template.specialty,'Neurology');
 const note={...emptyVoiceNote(),Subjective:'Fictional dizziness.'};
 const p=documentationProgress(note,'unassigned');assert.equal(p.filled,1);assert.equal(p.unassigned,true);assert.deepEqual(p.missing,['Objective','Assessment','Plan']);
 const out=formattedPracticeExport(note,'neurology','unassigned',true);assert.match(out,/Neurology consultation/);assert.match(out,/Practice reviewed — unsigned/);assert.match(out,/OBJECTIVE\nNot documented/);assert.match(out,/UNASSIGNED — REVIEW REQUIRED/);assert.doesNotMatch(out,/cranial nerves/);
});

test('new full encounter recording cannot inherit a prior explicit section and edited notes can merge safely',()=>{
 const first=appendDictationSegment('','old fictional cough','Subjective').text;
 const second=appendDictationSegment(first,'Recorded temperature is 98.6 degrees. Clinician plans follow-up.','All sections').text;
 const result=organizePracticeNarrative(second);
 assert.equal(result.note.Subjective,'old fictional cough');
 assert.equal(result.note.Objective,'Recorded temperature is 98.6 degrees.');
 assert.equal(result.note.Plan,'Clinician plans follow-up.');
 const edited={...emptyVoiceNote(),Subjective:'Manually corrected fictional cough.'};
 const addition=appendedPracticeSource(first,second);
 assert.ok(addition);
 const merged=mergePracticeDraft(edited,'Existing unassigned.',addition);
 assert.equal(merged.note.Subjective,edited.Subjective);
 assert.equal(merged.note.Objective,result.note.Objective);
 assert.equal(merged.unassigned,'Existing unassigned.');
 assert.equal(appendedPracticeSource(first,'Changed earlier source.'),null);
 assert.equal(suggestNarrativeSection('Patient reports cough and recorded temperature is 98.6.'),null);
});

test('initial dictation can be merged into a clinician-typed blank-source SOAP draft',()=>{
 const prior={...emptyVoiceNote(),Subjective:'Typed fictional history.'};
 const source=appendDictationSegment('','Recorded fictional temperature.','Objective').text;
 const delta=appendedPracticeSource('',source);
 assert.equal(delta,source);
 const merged=mergePracticeDraft(prior,'',delta);
 assert.equal(merged.note.Subjective,prior.Subjective);
 assert.equal(merged.note.Objective,'Recorded fictional temperature.');
 assert.equal(appendedPracticeSource('','  '),null);
});
