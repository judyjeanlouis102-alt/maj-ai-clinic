import { AzureOpenAI } from "openai";
import { getSpecialtyPrompt } from "./claim-intelligence";

import type { ClaimRecord } from "./claim-intake";
type AppealInput = {name: unknown; diagnosis: unknown; cptCode: unknown; denialReason?: unknown; validation?: unknown; payerRules?: unknown; documentationIntelligence?: unknown};
const documented = (x: unknown): string => typeof x === "string" && x.trim() ? x.trim() : "Not documented";
export async function generateAutomatedAppeal(claimData: AppealInput) {
  try {
    const apiKey = process.env.AZURE_OPENAI_API_KEY || process.env.AZURE_OPENAI_KEY;
    if (!apiKey || !process.env.AZURE_OPENAI_ENDPOINT) throw new Error("Appeal AI is not configured.");
    const client = new AzureOpenAI({ apiKey, endpoint: process.env.AZURE_OPENAI_ENDPOINT,
      deployment: process.env.AZURE_OPENAI_DEPLOYMENT || "gpt-4o", apiVersion: "2024-05-01-preview" });
    const specialtyContext = await getSpecialtyPrompt(documented(claimData.cptCode));

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an expert Medical Billing & Appeals Specialist.
                    Use this specialty guidance: ${specialtyContext}.
                    Write a draft appeal for human review. Never invent evidence or citations.`
        },
        {
          role: "user",
          content: `Patient: ${documented(claimData.name)}. Diagnosis: ${documented(claimData.diagnosis)}. CPT: ${documented(claimData.cptCode)}. Denial reason: ${documented(claimData.denialReason)}.`
        },
      ],
    });

    return response.choices[0].message.content;
  } catch (error) {

    throw error;
  }
}
export async function buildDenialRecovery(
claimRecord: ClaimRecord,
validation?: unknown,
payerRules?: unknown,
documentationIntelligence?: unknown
) {
return generateAutomatedAppeal({
name: claimRecord.patient?.fullName,
 diagnosis: claimRecord.diagnosisCodes?.join(", "),
 cptCode: claimRecord.procedureCodes?.[0]?.code,
 denialReason: claimRecord.documentation?.denialReason,
validation,
payerRules,
documentationIntelligence,
});
}
