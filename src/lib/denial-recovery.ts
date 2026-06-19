import { AzureOpenAI } from "openai";
import { getSpecialtyPrompt } from "./claim-intelligence";

const client = new AzureOpenAI({
  
  apiKey: process.env.AZURE_OPENAI_API_KEY || process.env.AZURE_OPENAI_KEY,
  
  endpoint: "https://outreach-3350-resource.openai.azure.com/", 
  
  deployment: "gpt-4o", 
  apiVersion: "2024-05-01-preview", 
});

export async function generateAutomatedAppeal(claimData: any) {
  try {
    const specialtyContext = await getSpecialtyPrompt(claimData.cptCode);

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { 
          role: "system", 
          content: `You are an expert Medical Billing & Appeals Specialist. 
                    Use this specialty guidance: ${specialtyContext}. 
                    Write a formal, legally-sound appeal letter.` 
        },
        { 
          role: "user", 
          content: `Patient: ${claimData.name}. Diagnosis: ${claimData.diagnosis}. CPT: ${claimData.cptCode}.` 
        },
      ],
    });

    return response.choices[0].message.content;
  } catch (error) {
    console.error("Pipeline Error:", error);
    throw error;
  }
}
export async function buildDenialRecovery(
claimRecord: any,
validation?: any,
payerRules?: any,
documentationIntelligence?: any
) {
return generateAutomatedAppeal({
...claimRecord,
validation,
payerRules,
documentationIntelligence,
});
}