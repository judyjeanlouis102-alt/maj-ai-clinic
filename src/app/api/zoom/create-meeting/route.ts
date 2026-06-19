import { NextResponse } from "next/server";

export const runtime = "nodejs";

async function getZoomAccessToken() {
const accountId = process.env.ZOOM_ACCOUNT_ID!;
const clientId = process.env.ZOOM_CLIENT_ID!;
const clientSecret = process.env.ZOOM_CLIENT_SECRET!;

const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

const res = await fetch(
`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`,
{
method: "POST",
headers: {
Authorization: `Basic ${basicAuth}`,
},
}
);

const data = await res.json();

if (!res.ok) {
throw new Error(data.reason || data.error || "Zoom token failed");
}

return data.access_token;
}

export async function POST(req: Request) {
try {
const body = await req.json();

const {
appointmentId,
patientName,
appointmentDate,
appointmentTime,
reasonForVisit,
} = body;

const accessToken = await getZoomAccessToken();
const hostUserId = process.env.ZOOM_HOST_USER_ID!;

const startTime =
appointmentDate && appointmentTime
? new Date(`${appointmentDate}T${appointmentTime}`).toISOString()
: new Date(Date.now() + 10 * 60 * 1000).toISOString();

const meetingRes = await fetch(
`https://api.zoom.us/v2/users/${encodeURIComponent(hostUserId)}/meetings`,
{
method: "POST",
headers: {
Authorization: `Bearer ${accessToken}`,
"Content-Type": "application/json",
},
body: JSON.stringify({
topic: `MAJ Telehealth Visit - ${patientName || "Patient"}`,
type: 2,
start_time: startTime,
duration: 30,
timezone: "America/New_York",
agenda: reasonForVisit || "Telehealth appointment",
settings: {
waiting_room: true,
join_before_host: false,
mute_upon_entry: true,
approval_type: 0,
},
}),
}
);

const meeting = await meetingRes.json();

if (!meetingRes.ok) {
throw new Error(meeting.message || "Zoom meeting creation failed");
}

return NextResponse.json({
success: true,
meetingId: meeting.id,
joinUrl: meeting.join_url,
startUrl: meeting.start_url,
password: meeting.password || "",
});
} catch (error: any) {
return NextResponse.json(
{ error: error.message || "Zoom meeting failed" },
{ status: 500 }
);
}
}