import { NextResponse } from "next/server";
import { runSyntheticEligibility } from "@/lib/insurance-network";
import { createSupabaseServerClient } from "@/lib/supabase-server";
export const runtime = "nodejs";
export async function POST() {
  if (process.env.MAJ_DEPLOYMENT_MODE === "isolated-synthetic") return NextResponse.json({ error: "External insurance requests are disabled in isolated rehearsal." }, { status: 503 });
  const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
  if (!user || !["admin", "clinic_admin", "biller"].includes(user.app_metadata?.role)) return NextResponse.json({ error: "Verified billing staff required." }, { status: 403 });
  if (!process.env.STEDI_TEST_API_KEY || process.env.MAJ_STEDI_TEST_APPROVED !== "true") {
    return NextResponse.json({ error: "Eligibility sandbox not configured. No transaction was sent." }, { status: 503 });
  }
  try {
    return NextResponse.json(await runSyntheticEligibility(process.env.STEDI_TEST_API_KEY));
  } catch {
    return NextResponse.json({ error: "Sandbox test failed. Verify test API key." }, { status: 502 });
  }
}
