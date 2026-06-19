import { NextResponse } from 'next/server';
import { processAirtableClaims } from '@/lib/airtable-sync';

// This allows Airtable to talk to your local computer without being blocked
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function POST() {
  console.log("🚀 Webhook hit! Airtable is requesting an appeal...");

  try {
    // We run this without 'await' if it takes too long, 
    // or keep 'await' to ensure it finishes before responding.
    await processAirtableClaims();
    
    return NextResponse.json({ message: "Success" }, { headers: corsHeaders });
  } catch (error) {
    console.error("❌ Sync Error:", error);
    return NextResponse.json({ error: "Internal Error" }, { status: 500, headers: corsHeaders });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}
