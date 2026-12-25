#!/usr/bin/env bash
# Explicit, disposable empty-stage installation. No source exports or cloud connections.
set -euo pipefail
[[ ${MAJ_SYNTHETIC_HOST_APPROVED:-} == YES && ${MAJ_EMPTY_STAGE_SCHEMA_APPROVED:-} == YES ]] ||
 { echo "Refused: explicitly authorize empty synthetic database only."; exit 2; }
[[ $# == 3 ]] || { echo "Usage: apply-synthetic-schema.sh UPSTREAM APP_CHECKOUT PRIVATE_ENV"; exit 2; }
upstream=$1; app=$2; envfile=$3
"$app/deploy/aws/staging-compose.sh" config "$upstream" "$app" "$envfile"
compose=(env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock compose --project-name majclinic-synthetic --env-file "$envfile" -f "$upstream/docker-compose.yml" -f "$app/deploy/aws/compose.staging.yml")
# Only this named project and its database container, never an external connection URI.
db=( "${compose[@]}" exec -T db psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres )
present=$("${db[@]}" -Atc "select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid where n.nspname='public' and c.relkind in ('r','p') and c.relname like 'maj_%'")
[[ "$present" == 0 ]] || { echo "Refused: stage already has MAJ tables. Review migration history manually."; exit 2; }
users=$("${db[@]}" -Atc "select count(*) from auth.users")
[[ "$users" == 0 ]] || { echo "Refused: stage already contains users."; exit 2; }
# Wrap all files in one transaction, stripping only standalone BEGIN/COMMIT lines.
{
  echo "BEGIN;"
  for f in billing-workflow.sql marketplace-link.sql payer-rules-workflow.sql live-eligibility-workflow.sql aws-tenant-integrity.sql; do
    sed -E '/^[[:space:]]*(begin|commit);[[:space:]]*$/Id' "$app/schema/$f"
  done
  echo "COMMIT;"
} | "${db[@]}"
count=$("${db[@]}" -Atc "select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid where n.nspname='public' and c.relkind='r' and c.relname like 'maj_%' and c.relrowsecurity")
[[ "$count" == 9 ]] || { echo "Unexpected RLS table count; investigate."; exit 2; }
echo "Synthetic schema installed: 9 RLS tables. This is not a production migration."
