import { NextResponse } from "next/server";
import { Resend } from "resend";



export async function POST(req: Request) {
try {
if (!process.env.RESEND_API_KEY) return NextResponse.json({error:"Email service unavailable."}, {status:503});
const resend = new Resend(process.env.RESEND_API_KEY);
const body = await req.json();

const { patientEmail, patientName, telehealthLink } = body;

if (!patientEmail || !telehealthLink) {
return NextResponse.json(
{ error: "Missing patient email or telehealth link" },
{ status: 400 }
);
}

await resend.emails.send({
from: "MAJ Healthcare OS <onboarding@resend.dev>",
to: patientEmail,
subject: "Your Telehealth Visit Link",
html: `
<div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827;">
<h2>Your Telehealth Visit Link</h2>
<p>Hello ${patientName || "there"},</p>
<p>Your provider has prepared your telehealth visit link.</p>
<p>
<a href="${telehealthLink}" style="background:#2563eb;color:white;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold;">
Join Telehealth Visit
</a>
</p>
<p>Link: ${telehealthLink}</p>
<p>Thank you,<br/>MAJ Healthcare OS</p>
</div>
`,
});

return NextResponse.json({ success: true });
} catch (error: any) {
return NextResponse.json(
{ error: error.message || "Telehealth email failed" },
{ status: 500 }
);
}
}