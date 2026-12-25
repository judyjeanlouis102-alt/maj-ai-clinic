import { NextResponse } from "next/server";
import { searchPayers } from "@/lib/insurance-network";
import { createSupabaseServerClient } from "@/lib/supabase-server";
export const runtime = "nodejs";
export async function GET(req: Request) {
  if (process.env.MAJ_DEPLOYMENT_MODE === "isolated-synthetic") return NextResponse.json({ error: "External insurance requests are disabled in isolated rehearsal." }, { status: 503 });
  const { data: { user } } = await (await createSupabaseServerClient()).auth.getUser();
  if (!user || !["admin", "clinic_admin", "clinician", "provider", "biller", "staff"].includes(user.app_metadata?.role)) return NextResponse.json({ error: "Verified staff required." }, { status: 403 });
  const key = process.env.STEDI_TEST_API_KEY;
  if (!key || process.env.MAJ_STEDI_TEST_APPROVED !== "true") return NextResponse.json({ error: "Payer directory not connected. Configure a verified Stedi test API key." }, { status: 503 });
  const query = new URL(req.url).searchParams.get("query") || "";
  if (query.trim().length < 2 || query.length > 120) return NextResponse.json({ error: "Enter a payer name or ID." }, { status: 400 });
  try {
    return NextResponse.json({ items: await searchPayers(key, query), mode: "directory", notice: "Network listing is not proof of enrollment or coverage." });
  } catch {
    return NextResponse.json({ error: "Payer directory unavailable. Verify key and connection." }, { status: 502 });
  }
}
