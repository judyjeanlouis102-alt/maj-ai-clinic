import { NextResponse } from "next/server";
import { Resend } from "resend";



export async function POST(req: Request) {
try {
if (!process.env.RESEND_API_KEY) return NextResponse.json({error:"Email service unavailable."}, {status:503});
const resend = new Resend(process.env.RESEND_API_KEY);
const body = await req.json();

const {
patientEmail,
patientName,
status,
appointmentDate,
appointmentTime,
appointmentType,
reasonForVisit,
} = body;

if (!patientEmail) {
return NextResponse.json(
{ error: "Missing patient email" },
{ status: 400 }
);
}

const isAccepted = status === "accepted";

const subject = isAccepted
? "Your appointment has been confirmed"
: "Your appointment has been cancelled";

const html = `
<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
<h2>${subject}</h2>

<p>Hello ${patientName || "there"},</p>

<p>
Your appointment request has been
<strong>${isAccepted ? "accepted" : "cancelled"}</strong>.
</p>

<div style="background:#f8fafc; padding:16px; border-radius:12px; border:1px solid #e5e7eb;">
<p><strong>Date:</strong> ${appointmentDate || "Not specified"}</p>
<p><strong>Time:</strong> ${appointmentTime || "Not specified"}</p>
<p><strong>Type:</strong> ${appointmentType || "Not specified"}</p>
<p><strong>Reason:</strong> ${reasonForVisit || "Not documented"}</p>
</div>

<p>
Thank you,<br/>
MAJ Healthcare OS
</p>
</div>
`;

await resend.emails.send({
from: "MAJ Healthcare OS <onboarding@resend.dev>",
to: patientEmail,
subject,
html,
});

return NextResponse.json({ success: true });
} catch (error: any) {
return NextResponse.json(
{ error: error.message || "Email failed" },
{ status: 500 }
);
}
}