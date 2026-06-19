import { NextResponse } from "next/server";
import { getSubmissionAdapter } from "@/lib/submission-adapters";

export async function POST(req: Request) {
try {
const body = await req.json();

const externalId =
typeof body?.externalId === "string" ? body.externalId.trim() : "";
const adapterName =
typeof body?.adapter === "string" ? body.adapter.trim() : "mock";

if (!externalId) {
return NextResponse.json(
{ error: "externalId is required." },
{ status: 400 }
);
}

const adapter = getSubmissionAdapter(adapterName);
const status = await adapter.checkStatus(externalId);

return NextResponse.json(status);
} catch (error: any) {
console.error("CLAIM STATUS ERROR:", error);

return NextResponse.json(
{
error: "Failed to check claim status.",
details: error?.message || "Unknown",
},
{ status: 500 }
);
}
}
