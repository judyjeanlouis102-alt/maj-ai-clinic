/** Fictional practice only. Pure local formatting; never generates clinical facts. */
export const noteSections = ["Subjective","Objective","Assessment","Plan"] as const;
export type VoiceSection = typeof noteSections[number];
export type VoiceTarget = VoiceSection | "All sections";
export type VoiceNote = Record<VoiceSection,string>;
export const MAX_TRANSCRIPT = 12000;
export const emptyVoiceNote = (): VoiceNote => ({Subjective:"",Objective:"",Assessment:"",Plan:""});
export const practiceScript = "Subjective section. Fictional patient reports a mild headache since yesterday. Objective section. Recorded temperature is 98.6 degrees Fahrenheit. Assessment section. Clinician documents headache without a new diagnosis. Plan section. Clinician documents follow-up next week.";
export function formatPracticeDictation(source:string,target:VoiceTarget) {
  const text=source.trim();
  if(!text || text.length>MAX_TRANSCRIPT)throw new Error("Enter a fictional transcript of up to 12,000 characters.");
  const note=emptyVoiceNote();
  if(target!=="All sections"){
    if(!noteSections.includes(target))throw new Error("Choose a SOAP section.");
    note[target]=text;
    return {note,unassigned:""};
  }
  // Explicit spoken section markers anywhere or headings at a line/sentence
  // boundary. Do not classify prose or infer a finding, diagnosis or plan.
  const pattern=/\b(subjective|objective|assessment|plan)\s+section\b\s*[:.\-–—]?\s*|(?:^|[\n\r]|[.!?;]\s+)(subjective|objective|assessment|plan)\s*[:.\-–—]\s*/gi;
  const markers=Array.from(text.matchAll(pattern));
  if(!markers.length)return {note,unassigned:text};
  let unassigned=text.slice(0,markers[0].index).trim();
  for(let i=0;i<markers.length;i++){
    const match=markers[i], key=noteSections.find(k=>k.toLowerCase()===(match[1]||match[2]).toLowerCase())!;
    let value=text.slice(match.index!+match[0].length, i+1<markers.length?markers[i+1].index!:text.length).trim();
    // Preserve punctuation consumed as the boundary before the next heading.
    const boundary=i+1<markers.length?markers[i+1][0][0]:"";
    if(value&&/[.!?;]/.test(boundary)&&!/[.!?;]$/.test(value))value+=boundary;
    if(value)note[key]=[note[key],value].filter(Boolean).join("\n");
  }
  // A lone separator before the first heading is not clinical content.
  if(/^[\s.:;\-–—]*$/.test(unassigned))unassigned="";
  return {note,unassigned};
}
export function missingVoiceSections(note:VoiceNote){return noteSections.filter(s=>!note[s].trim());}
export function practiceNoteText(note:VoiceNote,unassigned=""){
  return ["FICTIONAL PRACTICE — UNSIGNED SOAP NOTE",...noteSections.map(k=>k.toUpperCase()+"\n"+(note[k].trim()||"Not documented.")),...(unassigned.trim()?["UNASSIGNED — REVIEW REQUIRED\n"+unassigned.trim()]:[]),"Fictional training only. Not a medical record."].join("\n\n");
}

export interface SpeechResultLike {isFinal:boolean;[index:number]:{transcript:string}}
export interface SpeechResultEventLike {results:ArrayLike<SpeechResultLike>;resultIndex:number}
/** The browser reports a mutable, cumulative result list. Rebuild the session
 * snapshot instead of appending events, so repeated interim/final events
 * never duplicate words. */
export function readSpeechResults(event:SpeechResultEventLike){
  const final:string[]=[],interim:string[]=[];
  for(let i=0;i<event.results.length;i++){
    const item=event.results[i], value=item?.[0]?.transcript?.trim();
    if(value)(item.isFinal?final:interim).push(value);
  }
  return {final:final.join(" "),interim:interim.join(" ")};
}
export function speechErrorMessage(code:string){
  const errors:Record<string,string>={
    "not-allowed":"Microphone or speech recognition is blocked. Allow microphone access in your browser settings, then try again.",
    "service-not-allowed":"Speech service is unavailable or blocked. Try browser voice mode after acknowledging its privacy notice, or type a fictional transcript.",
    "audio-capture":"No usable microphone was found. Check your device or headphones.",
    "no-speech":"No speech was detected. Start talking after the microphone says Listening.",
    "network":"Your browser could not connect to its speech service. Check your connection, use supported on-device mode, or type your fictional transcript.",
    "language-not-supported":"This speech language is unavailable in your browser.",
    "aborted":"Dictation stopped."
  };
  return errors[code]||"Speech recognition stopped. Try again or type a fictional transcript.";
}

/** Capture intent is explicit per recording. The marker stays with the chunk,
 * so subsequent recordings for other sections do not reassign prior text. */
export const segmentDivider="\n\n--- New dictation ---\n";
export function appendDictationSegment(previous:string,spoken:string,target:VoiceTarget){
  const old=previous.trim(),words=spoken.trim();
  if(!words)return {text:old,limited:false};
  if(target!=="All sections"&&!noteSections.includes(target))throw new Error("Invalid dictation destination.");
  const segment=target==="All sections"?words:target+" section. "+words;
  const combined=[old,segment].filter(Boolean).join(segmentDivider);
  return {text:combined.slice(0,MAX_TRANSCRIPT),limited:combined.length>MAX_TRANSCRIPT};
}

/** Conservative, optional organization of unlabeled speech. These are
 * placement suggestions only; the original sentences are never rewritten. */
export function suggestNarrativeSection(sentence:string):VoiceSection|null{
  const s=sentence.trim().replace(/^[-•]\s*/,"");
  const rules:Record<VoiceSection,RegExp> = {
    Subjective:/^(?:(?:fictional |sample )?patient\s+(?:reports?|states?|says?|describes?|denies|endorses|complains?\s+of|presents?\s+with|notes?|has a history of)|chief complaint\b|history of present illness\b|reported symptoms?\b|review of systems\b)/i,
    Objective:/^(?:(?:recorded\s+)?(?:vital signs?|blood pressure|heart rate|respiratory rate|temperature|oxygen saturation|weight|pulse\s+(?:is|was)|bp\s+\d|hr\s+\d|spo2\s+\d)\b|(?:on|during)\s+(?:physical |neurological )?exam(?:ination)?\b|(?:physical|neurological)\s+exam(?:ination)?\b|examination\s+(?:shows?|reveals?|documents?)\b|(?:lab|laboratory|imaging)\s+(?:result|report)s?\b)/i,
    Assessment:/^(?:clinician\s+(?:assesses|documented an assessment|documents an assessment|diagnoses|documented a diagnosis|documents a diagnosis|suspects)|provider\s+(?:assesses|diagnoses|documents an assessment)|documented\s+(?:clinical assessment|diagnosis)\b|assessment\s+(?:is|was)\b)/i,
    Plan:/^(?:clinician\s+(?:plans?|recommends?|advises?|instructs?|documents a plan)|provider\s+(?:plans?|recommends?|advises?|instructs?|documents a plan)|(?:follow[- ]?up|return visit)\s+(?:planned|scheduled|documented|in\b)|plan\s+(?:is|was|to)\b|(?:treatment|medication|test)\s+plan\b)/i,
  };
  const found=noteSections.filter(k=>rules[k].test(s));
  // Leave complex mixed statements unassigned rather than silently classifying.
  if(found.length!==1)return null;
  const remainder=s.replace(rules[found[0]],"");
  if(/\b(?:(?:clinician|provider)\s+(?:assesses|diagnoses|suspects|plans?|recommends?|advises?|instructs?)|(?:recorded\s+)?(?:blood pressure|heart rate|temperature|oxygen saturation)\s+(?:is|was|\d)|patient\s+(?:reports?|denies|states?|describes?))\b/i.test(remainder))return null;
  return found[0];
}
function splitSourceStatements(text:string):string[]{
  // Avoid splitting decimal values (98.6), abbreviations or headings by a bare
  // period. Intl.Segmenter is used where supported; line breaks are explicit.
  if(typeof Intl.Segmenter==="function"){
    const segmenter=new Intl.Segmenter("en",{granularity:"sentence"});
    return text.split(/\r?\n/).flatMap(line=>Array.from(segmenter.segment(line),part=>part.segment.trim()).filter(Boolean));
  }
  return text.split(/\r?\n|(?<=[.!?])\s+(?=[A-Z])/).map(s=>s.trim()).filter(Boolean);
}
export function organizePracticeNarrative(source:string,smart=true){
  if(source.length>MAX_TRANSCRIPT||!source.trim())throw new Error("Enter a fictional transcript of up to 12,000 characters.");
  if(source.includes(segmentDivider)){
    const note=emptyVoiceNote(),unassigned:string[]=[],suggestions:{section:VoiceSection;text:string}[]=[];
    for(const part of source.split(segmentDivider).map(p=>p.trim()).filter(Boolean)){
      const entry=organizePracticeNarrative(part,smart);
      for(const section of noteSections)note[section]=[note[section],entry.note[section]].filter(Boolean).join("\n");
      if(entry.unassigned)unassigned.push(entry.unassigned);
      suggestions.push(...entry.suggestions);
    }
    return {note,unassigned:unassigned.join("\n"),suggestions};
  }
  const result=formatPracticeDictation(source,"All sections");
  const suggestions:{section:VoiceSection;text:string}[]=[];
  if(!smart||!result.unassigned)return {...result,suggestions};
  const remaining:string[]=[];
  for(const sentence of splitSourceStatements(result.unassigned)){
    const section=suggestNarrativeSection(sentence);
    if(!section){remaining.push(sentence);continue;}
    // Store each proposed placement for a visible review trail.
    suggestions.push({section,text:sentence});
  }
  for(const section of noteSections){
    const placed=suggestions.filter(s=>s.section===section).map(s=>s.text);
    if(placed.length)result.note[section]=[...placed,result.note[section]].filter(Boolean).join("\n");
  }
  return {...result,unassigned:remaining.join("\n"),suggestions};
}
export const practiceTemplates=[
 {id:"follow-up",label:"Office follow-up",specialty:"Primary care",prompts:{Subjective:"Reason for visit, interval symptoms, patient-reported changes.",Objective:"Recorded vitals, relevant exam and results.",Assessment:"Clinician's documented assessment and unresolved questions.",Plan:"Documented follow-up, treatment decisions, counseling."}},
 {id:"consult",label:"New consultation",specialty:"General medicine",prompts:{Subjective:"Referral reason, history of present illness, relevant history.",Objective:"Documented exam, vital signs, reviewed records and results.",Assessment:"Explicit clinician assessment and differential, if documented.",Plan:"Documented recommendations and communication with referring clinician."}},
 {id:"telehealth",label:"Telehealth follow-up",specialty:"Telehealth",prompts:{Subjective:"Visit reason, reported symptoms and changes.",Objective:"Observed findings and examination limitations, if documented.",Assessment:"Clinician's documented assessment.",Plan:"Documented instructions, follow-up and next steps."}},
 {id:"neurology",label:"Neurology consultation",specialty:"Neurology",prompts:{Subjective:"Presenting symptoms, onset, course, relevant history.",Objective:"Documented mental status, cranial nerves, motor/sensory, gait or tests.",Assessment:"Clinician's explicit neurologic assessment.",Plan:"Documented investigation, treatment and follow-up decisions."}},
 {id:"cardiology",label:"Cardiology follow-up",specialty:"Cardiology",prompts:{Subjective:"Reported symptoms, interval changes, relevant history.",Objective:"Recorded vitals, examination and reviewed cardiac tests.",Assessment:"Clinician's explicit cardiac assessment.",Plan:"Documented medication decisions, tests and follow-up."}}
] as const;
export type PracticeTemplateId=typeof practiceTemplates[number]["id"];
export function getPracticeTemplate(id:string){return practiceTemplates.find(t=>t.id===id)||practiceTemplates[0];}
export function documentationProgress(note:VoiceNote,unassigned=""){
 const missing=missingVoiceSections(note);
 return {filled:noteSections.length-missing.length,total:noteSections.length,missing,unassigned:!!unassigned.trim(),words:noteSections.reduce((count,k)=>count+(note[k].trim()?note[k].trim().split(/\s+/).length:0),0)};
}
export function formattedPracticeExport(note:VoiceNote,templateId:string,unassigned="",reviewed=false){
 const template=getPracticeTemplate(templateId);
 return ["MAJCLINIC | FICTIONAL PRACTICE DOCUMENTATION",template.label+" · "+template.specialty,reviewed?"Practice reviewed — unsigned":"Unsigned draft — review required",practiceNoteText(note,unassigned)].join("\n\n");
}

/** Only merge clearly separate new recordings. Editing earlier source text
 * requires an explicit rebuild, never an implicit overwrite of note edits. */
export function appendedPracticeSource(previous:string,next:string){
 if(!previous.trim())return next.trim()?next:null;
 const prefix=previous.trim()+segmentDivider;
 return previous.trim()&&next.startsWith(prefix)&&next.slice(prefix.length).trim()?next.slice(prefix.length):null;
}
export function mergePracticeDraft(note:VoiceNote,unassigned:string,source:string,smart=true){
 const additional=organizePracticeNarrative(source,smart);
 const merged={...note};
 for(const section of noteSections)merged[section]=[note[section],additional.note[section]].filter(Boolean).join("\n");
 return {note:merged,unassigned:[unassigned,additional.unassigned].filter(Boolean).join("\n"),suggestions:additional.suggestions};
}
