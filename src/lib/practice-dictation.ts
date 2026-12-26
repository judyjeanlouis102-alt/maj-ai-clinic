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
