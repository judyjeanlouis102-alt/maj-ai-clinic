/** This release has NO public clinical mode. The only other mode is the
 * isolated, synthetic-only rehearsal on an explicitly configured local host.
 * Cloud hosting always stays in public demonstration mode, even if an old
 * deployment environment contains stale clinical/live flags. A future live
 * release must change this guard through reviewed code and approvals.
 */
export function isIsolatedRehearsal(): boolean {
  return process.env.VERCEL !== "1" &&
    process.env.MAJ_DEPLOYMENT_MODE === "isolated-synthetic" &&
    process.env.NEXT_PUBLIC_MAJ_SYNTHETIC_ONLY === "1";
}
