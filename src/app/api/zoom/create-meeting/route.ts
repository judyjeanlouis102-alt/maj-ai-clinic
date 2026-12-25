import { NextResponse } from "next/server";
export const runtime="nodejs";
export async function POST() {
  return NextResponse.json({error:"Video creation disabled pending verified clinic-scoped host, patient identity and signed vendor agreement."},{status:503});
}
