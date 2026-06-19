import Airtable from 'airtable';
import { generateAutomatedAppeal } from './denial-recovery';

const base = new Airtable({ apiKey: process.env.AIRTABLE_TOKEN }).base('appMl6bjmM9osOAkq');
const table = base('Medical Claims');
export async function processAirtableClaims() {
  try {
    const records = await table.select({
      maxRecords: 10,
      view: "Grid view"
    }).firstPage();

    for (const record of records) {
      const status = record.get('Status'); // Let's assume you have a Status column
      
      if (status === 'Needs Appeal') {
        const claimData = {
      name: record.get('Patient Name'),
      diagnosis: record.get('Diagnosis'),
      cptCode: record.get('CPT Code'),
      denialReason: record.get('Denial Reason'),
      doctorName: record.get('Doctor Name'), 
      npi: record.get('NPI Number'), 
      clinic: record.get('Clinic Name')
    };

        const letter = await generateAutomatedAppeal(claimData);

        if (letter) {
          await table.update(record.id, {
            "Generated Appeal": letter,
            "Status": "Appeal Completed"
          });
          console.log(`✅ Updated Airtable for ${claimData.name}`);
        }
      }
    }
  } catch (error) {
    console.error("Airtable Sync Error:", error);
  }
}