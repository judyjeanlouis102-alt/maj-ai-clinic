import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { configuredServerSupabaseEndpoint } from "./supabase-endpoint";

export async function createSupabaseServerClient() {
  const store = await cookies();
  const endpoint = configuredServerSupabaseEndpoint();
  return createServerClient(
    endpoint.url,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: { name: endpoint.cookieName }, cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch { /* Middleware handles refresh for read-only Server Components. */ }
      },
    } }
  );
}
