import Airtable from 'airtable';
import { generateAutomatedAppeal } from './denial-recovery';


export async function processAirtableClaims() {
  if (!process.env.AIRTABLE_TOKEN || !process.env.AIRTABLE_BASE_ID) throw new Error("Airtable is not configured.");
  const table = new Airtable({ apiKey: process.env.AIRTABLE_TOKEN }).base(process.env.AIRTABLE_BASE_ID)("Medical Claims");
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
            "Status": "Needs Review"
          });

        }
      }
    }
  } catch (error) {
    throw error;
  }
}