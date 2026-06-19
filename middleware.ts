import { createMiddlewareClient } from "@supabase/auth-helpers-nextjs";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function middleware(req: NextRequest) {
const res = NextResponse.next();
const supabase = createMiddlewareClient({ req, res });

const {
data: { user },
} = await supabase.auth.getUser();

const { pathname } = req.nextUrl;

if (
pathname.startsWith("/api") ||
pathname.startsWith("/_next") ||
pathname === "/favicon.ico"
) {
return NextResponse.next();
}

if (!user && pathname.startsWith("/claims")) {
return NextResponse.redirect(new URL("/login", req.url));
}

if (user && pathname === "/login") {
return NextResponse.redirect(new URL("/claims", req.url));
}

return res;
}

export const config = {
matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
