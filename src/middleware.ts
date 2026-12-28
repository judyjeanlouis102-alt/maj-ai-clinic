import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configuredServerSupabaseEndpoint } from "./lib/supabase-endpoint";
import { approvedScribeRequest, clinicalScribeApproval } from "./lib/clinical-scribe";
import { isIsolatedRehearsal } from "./lib/release-mode";

const protectedPages = new Set(["dashboard", "claims", "risk", "scribe", "labs", "scheduling", "telehealth", "insurance", "billing", "refills"]);
const staffRoles = new Set(["admin", "clinic_admin", "clinician", "provider", "biller", "staff"]);

export async function middleware(req: NextRequest) {
  const segment = req.nextUrl.pathname.split("/")[1];
  const path = req.nextUrl.pathname;
  // Only these exact endpoints may bypass the general public API block.
  // Every handler independently verifies the approved host and authorization.
  if (path === "/clinical-scribe") {
    const res = NextResponse.next();
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("X-Frame-Options", "DENY");
    res.headers.set("Permissions-Policy", approvedScribeRequest(req.headers) && (clinicalScribeApproval().dictation||clinicalScribeApproval().localDictation) ? "microphone=(self), on-device-speech-recognition=(self)" : "microphone=()");
    return res;
  }
  if (path === "/api/clinical-scribe" || path === "/api/clinical-scribe/transcribe" || path === "/api/clinical-scribe/refills") {
    if (!approvedScribeRequest(req.headers, clinicalScribeApproval(), req.method !== "GET")) {
      return NextResponse.json({error:"MAJClinic public demonstration only. Approved clinical access is unavailable."},{status:503,headers:{"Cache-Control":"no-store"}});
    }
    return NextResponse.next();
  }
  // The public release permits only static/demo content. Reject every API,
  // including webhooks, before reading request bodies or contacting auth.
  if (!isIsolatedRehearsal()) {
    if (segment === "api") return NextResponse.json(
      {error:"MAJClinic public demonstration only. Live transactions and data collection are disabled."},
      {status:503,headers:{"Cache-Control":"no-store"}}
    );
    if (segment === "login" || protectedPages.has(segment)) {
      const publicViews:Record<string,string>={scribe:"scribe",claims:"claims",risk:"authorization",labs:"labs",scheduling:"schedule",telehealth:"telehealth",refills:"refills",insurance:"insurance",billing:"payments"};
      return NextResponse.redirect(new URL(publicViews[segment] ? "/workspace?view="+publicViews[segment] : "/workspace",req.url),307);
    }
    return NextResponse.next();
  }
  if (segment !== "api" && !protectedPages.has(segment)) return NextResponse.next();
  // The webhook authenticates separately with a server-held secret.
  if (req.nextUrl.pathname === "/api/webhook") return NextResponse.next();
  const api = segment === "api";
  const deny = (message: string, status: number) => api
    ? NextResponse.json({ error: message }, { status })
    : status === 401 ? NextResponse.redirect(new URL("/login", req.url))
      : new NextResponse(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  if (api && !["GET", "HEAD"].includes(req.method)) {
    const origin = req.headers.get("origin");
    // Next's internal URL may use a loopback/proxy hostname different from
    // the browser-facing Host. Match the actual request host and scheme.
    try {
      const parsed = new URL(origin || "");
      const host = req.headers.get("host");
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
      if (!host || parsed.host !== host || parsed.origin !== origin ||
          (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:"))) {
        return deny("Same-origin request required.", 403);
      }
    } catch { return deny("Same-origin request required.", 403); }
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return deny("Authentication is not configured.", 503);
  let res = NextResponse.next({ request: req });
  try {
    const endpoint = configuredServerSupabaseEndpoint();
    const supabase = createServerClient(endpoint.url, key, {
      cookieOptions: { name: endpoint.cookieName },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (cookies) => {
          cookies.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookies.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    });
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return deny("Sign in required.", 401);
    if (!staffRoles.has(String(user.app_metadata?.role || ""))) {
      return deny("Your clinic administrator must approve your staff account.", 403);
    }
    // Until cross-project tenant ownership and BAAs are confirmed, never
    // permit direct marketplace PHI access or real notifications in this build.
    if (req.nextUrl.pathname === "/scheduling" ||
        req.nextUrl.pathname === "/telehealth" ||
        ["/api/appointment-email", "/api/telehealth-email", "/api/zoom/create-meeting"].includes(req.nextUrl.pathname)) {
      return deny("Scheduling and telehealth await verified clinic-scoped access and vendor configuration.", 503);
    }
    if (api && (process.env.MAJ_DEPLOYMENT_MODE === "isolated-synthetic" ||
        (!req.nextUrl.pathname.startsWith("/api/insurance/") && process.env.MAJ_CLINICAL_PROCESSING_APPROVED !== "true"))) {
      return deny("Clinical processing is disabled pending privacy, vendor and security approval. Do not enter patient information.", 503);
    }
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  } catch {
    return deny("Authentication temporarily unavailable.", 503);
  }
}
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };

