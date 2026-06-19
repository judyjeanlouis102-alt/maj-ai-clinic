export type SpecialtyLogic = {
  keyFocus: string[];
  requiredKeywords: string[];
  appealStrategy: string;
};

export const SpecialtyBrain: Record<string, SpecialtyLogic> = {
  neurology: {
    keyFocus: ["Neurological deficits", "Reflexes", "Cranial nerves", "Motor weakness"],
    requiredKeywords: ["Babinski sign", "paresthesia", "gait instability", "progressive"],
    appealStrategy: "Focus on preventing permanent nerve damage and documenting 'red flag' physical exam findings that justify advanced imaging."
  },
  radiology: {
    keyFocus: ["Clinical indications", "Previous conservative treatment", "Gold standard"],
    requiredKeywords: ["Medically necessary", "diagnostic gold standard", "rule out malignancy", "pre-surgical planning"],
    appealStrategy: "Emphasize that the requested scan is the definitive next step in the clinical pathway and that less invasive tests have been exhausted."
  },
  "internal medicine": {
    keyFocus: ["Systemic symptoms", "Chronic condition management", "Lab trends"],
    requiredKeywords: ["Standard of care", "comorbidities", "acute exacerbation", "risk stratification"],
    appealStrategy: "Highlight the complexity of the patient’s multiple chronic conditions and how the denied service prevents hospital readmission."
  },
  "primary care": {
    keyFocus: ["Preventative necessity", "Early detection", "Referral justification"],
    requiredKeywords: ["Early intervention", "family history", "screening guidelines", "prophylactic"],
    appealStrategy: "Argue based on established clinical guidelines (e.g., USPSTF) and the cost-effectiveness of early diagnosis versus late-stage treatment."
  }
};

/**
 * Helper function to get the correct 'Brain' logic for your software.
 * Defaults to Internal Medicine if specialty is unknown.
 */
export function getSpecialtyLogic(specialty?: string): SpecialtyLogic {
  const normalized = specialty?.toLowerCase() || "internal medicine";
  return SpecialtyBrain[normalized] || SpecialtyBrain["internal medicine"];
}