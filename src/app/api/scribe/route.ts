import { NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";


export async function POST(req: Request) {
  try {
    if (!process.env.OPENAI_API_KEY) return Response.json({error:"AI service not configured."}, {status:503});
    const openai = new OpenAI({apiKey: process.env.OPENAI_API_KEY});
    const body = await req.json();

    const visitDetails = String(body.visitDetails || "").trim();
    const specialty = String(body.specialty || "General Medicine").trim();
    const visitType = String(body.visitType || "Office Visit").trim();

    if (!visitDetails) {
      return NextResponse.json(
        { error: "Missing visit details." },
        { status: 400 }
      );
    }

    const prompt = `
You are MAJ Healthcare OS Clinical Documentation Assistant.

Create a complete, professional, billing-aware clinical documentation package.

STRICT RULES:
- Do not invent facts.
- If something is missing, write "Not documented."
- Make it useful for a clinic provider.
- Include medical necessity language when supported.
- Return valid JSON only.

SPECIALTY:
${specialty}

VISIT TYPE:
${visitType}

VISIT DETAILS:
${visitDetails}

Return JSON exactly like this:
{
  "summary": "",
  "soapNote": {
    "subjective": "",
    "objective": "",
    "assessment": "",
    "plan": ""
  },
  "hpi": "",
  "ros": "",
  "physicalExam": "",
  "medicalNecessityStatement": "",
  "providerAddendum": "",
  "icd10Suggestions": [
    {
      "code": "",
      "description": "",
      "reason": ""
    }
  ],
  "cptSuggestions": [
    {
      "code": "",
      "description": "",
      "reason": ""
    }
  ],
  "priorAuthSupport": "",
  "claimReadinessNotes": "",
  "missingDocumentation": [],
  "patientFriendlySummary": ""
}
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a strict clinical documentation assistant. Return JSON only.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      response_format: { type: "json_object" },
    });

    const text = completion.choices[0].message.content || "{}";
    const result = JSON.parse(text);

    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Scribe generation failed." },
      { status: 500 }
    );
  }
}