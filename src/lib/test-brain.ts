import { processAirtableClaims } from "./airtable-sync";

async function runLiveAutomation() {
  console.log("🚀 MAJ-AI-CLINIC is checking Airtable for new denials...");
  await processAirtableClaims();
  console.log("✨ Process finished.");
}

runLiveAutomation();