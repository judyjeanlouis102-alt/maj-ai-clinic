/** Public, browser-only fictional encounters. No patient input or external processing. */
export const soapSections = ["Subjective", "Objective", "Assessment", "Plan"] as const;
export type SoapSection = typeof soapSections[number];
type Statement = { id: string; section: SoapSection; text: string };
type Encounter = { id: string; specialty: string; title: string; statements: Statement[] };

export const scribeEncounters: Encounter[] = [
  {
    id: "SCR-001", specialty: "Primary care", title: "Routine follow-up",
    statements: [
      {id:"S1",section:"Subjective",text:"Patient reports attending a routine follow-up and no new concerns today."},
      {id:"O1",section:"Objective",text:"Recorded blood pressure 124/78 mmHg; heart rate 72/min."},
      {id:"A1",section:"Assessment",text:"Clinician documents routine follow-up of previously diagnosed hypertension."},
      {id:"P1",section:"Plan",text:"Clinician documents continuing the existing care plan and a routine follow-up."},
    ],
  },
  {
    id: "SCR-002", specialty: "Neurology", title: "Headache follow-up",
    statements: [
      {id:"S1",section:"Subjective",text:"Patient reports intermittent headaches and presents for follow-up."},
      {id:"O1",section:"Objective",text:"Clinician documents an examination with no new focal neurological findings."},
      {id:"A1",section:"Assessment",text:"Clinician documents headache follow-up; no new diagnosis recorded."},
      {id:"P1",section:"Plan",text:"Clinician documents reviewing the symptom diary and arranging follow-up; no new medication or test is documented."},
    ],
  },
  {
    id: "SCR-003", specialty: "Cardiology", title: "Incomplete encounter",
    statements: [
      {id:"S1",section:"Subjective",text:"Patient reports attending a scheduled cardiology follow-up."},
      {id:"O1",section:"Objective",text:"Vitals are recorded in the fictional encounter: heart rate 76/min."},
    ],
  },
];
export function buildSampleScribeNote(encounterId: string, selectedIds: readonly string[]) {
  const encounter = scribeEncounters.find(item=>item.id===encounterId);
  if (!encounter) throw new Error("Unknown fictional encounter.");
  if (!selectedIds.length || selectedIds.some(id=>!encounter.statements.some(statement=>statement.id===id))) throw new Error("Select documented sample statements.");
  const statements = encounter.statements.filter(statement=>selectedIds.includes(statement.id));
  const sections = soapSections.map(section=>({
    section,
    text: statements.filter(item=>item.section===section).map(item=>item.text).join("\n") || "Not documented.",
  }));
  const missing = sections.filter(section=>section.text==="Not documented.").map(section=>section.section);
  return {encounterId, title:encounter.title, specialty:encounter.specialty, sections, missing, complete:missing.length===0,
    text:["SAMPLE RECORD — UNSIGNED SOAP DRAFT",encounter.id+" · "+encounter.specialty+" · "+encounter.title,...sections.map(section=>section.section.toUpperCase()+"\n"+section.text),"Requires clinician review. No patient record, clinical approval, code, order or claim is generated."].join("\n\n")};
}
