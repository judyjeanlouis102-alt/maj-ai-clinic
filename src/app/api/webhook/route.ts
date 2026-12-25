import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export async function POST(req: Request) {
  const expected = process.env.MAJ_AIRTABLE_WEBHOOK_SECRET;
  const supplied = req.headers.get("authorization");
  if (process.env.MAJ_DEPLOYMENT_MODE === "isolated-synthetic" || !expected || process.env.MAJ_CLINICAL_PROCESSING_APPROVED !== "true" ||
      process.env.MAJ_AIRTABLE_SYNC_APPROVED !== "true") {
    return NextResponse.json({ error: "Airtable integration is not enabled." }, { status: 503 });
  }
  const a = Buffer.from(supplied || "");
  const b = Buffer.from("Bearer " + expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  try {
    const { processAirtableClaims } = await import("@/lib/airtable-sync");
    await processAirtableClaims();
    return NextResponse.json({ message: "Sync completed; generated appeals are drafts." });
  } catch {
    return NextResponse.json({ error: "Sync failed." }, { status: 502 });
  }
}
