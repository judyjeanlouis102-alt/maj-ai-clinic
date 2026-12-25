import OpenAI from "openai";


export async function POST(req: Request) {
try {
    if (!process.env.OPENAI_API_KEY) return Response.json({error:"AI service not configured."}, {status:503});
    const openai = new OpenAI({apiKey: process.env.OPENAI_API_KEY});
const { labText } = await req.json();

if (!labText || !labText.trim()) {
return new Response(JSON.stringify({ error: "Lab text is required." }), {
status: 400,
headers: { "Content-Type": "application/json" },
});
}

const response = await openai.chat.completions.create({
model: "gpt-4o-mini",
messages: [
{
role: "system",
content: `
You are an expert medical AI assistant.

When explaining lab results, ALWAYS use this format:

🔍 Interpretation:
Explain what the result means in simple terms

⚠️ Risks:
Explain possible complications

🧪 Possible causes:
List possible causes

📋 What to do next:
Give clear next steps

Be clear, structured, and professional.
`,
},
{
role: "user",
content: labText,
},
],
});

return new Response(
JSON.stringify({
explanation: response.choices[0].message.content,
}),
{
headers: { "Content-Type": "application/json" },
}
);
} catch (error) {
console.error("Clinical processing failed.");

return new Response(
JSON.stringify({ error: "Server error while analyzing labs." }),
{
status: 500,
headers: { "Content-Type": "application/json" },
}
);
}
}