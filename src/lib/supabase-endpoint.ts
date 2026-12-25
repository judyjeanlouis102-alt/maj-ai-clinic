// Preserve the browser's Supabase cookie namespace when the request-serving
// container calls an internal gateway. Never let a user choose this endpoint.
export function serverSupabaseEndpoint(publicUrl: string | undefined, internalUrl?: string) {
  if (!publicUrl) throw new Error("Supabase is not configured.");
  const external = new URL(publicUrl);
  if (!["http:", "https:"].includes(external.protocol) || external.username || external.password ||
      external.pathname !== "/" || external.search || external.hash) throw new Error("Invalid public Supabase URL.");
  const endpoint = internalUrl ? new URL(internalUrl) : external;
  if (!["http:", "https:"].includes(endpoint.protocol) || endpoint.username || endpoint.password ||
      endpoint.pathname !== "/" || endpoint.search || endpoint.hash) throw new Error("Invalid internal Supabase URL.");
  return {url: endpoint.origin, cookieName: "sb-" + external.hostname.split(".")[0] + "-auth-token"};
}
export function configuredServerSupabaseEndpoint() {
  return serverSupabaseEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.MAJ_SUPABASE_INTERNAL_URL);
}
