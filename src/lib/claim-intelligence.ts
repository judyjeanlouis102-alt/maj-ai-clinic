const common = "Draft an appeal for clinician review from documented facts only. Never invent prior therapies, findings, severity, codes, dates, contraindications, citations, policy requirements, or signatures. Mark missing evidence and request verification.";
export const specialtyPrompts = {
  neurology: common + " Consider documented neurological symptoms and treatment history.",
  oncology: common + " Consider documented diagnosis, indication and staging findings.",
  orthopedics: common + " Consider documented functional limitations and prior treatment.",
  general: common,
};

export async function getSpecialtyPrompt(cptCode: string) {
  const code = parseInt(cptCode);

  // Neurology - 64615 or 95xxx series
  if (code === 64615 || (code >= 95812 && code <= 95999)) {
    return specialtyPrompts.neurology;
  }
  
  // Oncology - PET & Nuclear
  if (code === 78815 || (code >= 77261 && code <= 77799)) {
    return specialtyPrompts.oncology;
  }

  // Orthopedics - 20000 series
  if (code >= 20000 && code <= 29999) {
    return specialtyPrompts.orthopedics;
  }

  return specialtyPrompts.general;
}

