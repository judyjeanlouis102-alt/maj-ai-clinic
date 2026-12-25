#!/usr/bin/env bash
# Local encrypted-host synthetic DB rehearsal backup. No S3 upload, no real exports.
set -euo pipefail
[[ ${MAJ_SYNTHETIC_HOST_APPROVED:-} == YES && ${MAJ_SYNTHETIC_BACKUP_APPROVED:-} == YES ]] ||
 { echo "Refused: synthetic backup requires explicit confirmation."; exit 2; }
[[ $# == 4 ]] || { echo "Usage: stage-backup.sh UPSTREAM APP_CHECKOUT PRIVATE_ENV PRIVATE_BACKUP_DIR";exit 2; }
upstream=$1; app=$2; envfile=$3; dest=$4
[[ "$dest" = /* && -d "$dest" && ! -L "$dest" && $(stat -c %a "$dest") == 700 ]] || { echo "Need private 0700 absolute destination on encrypted disk"; exit 2; }
"$app/deploy/aws/staging-compose.sh" config "$upstream" "$app" "$envfile"
compose=(env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock compose --project-name majclinic-synthetic --env-file "$envfile" -f "$upstream/docker-compose.yml" -f "$app/deploy/aws/compose.staging.yml")
umask 077
out=$(mktemp "$dest/maj-synthetic-XXXXXX.backup")
trap 'rm -f "$out"' ERR
"${compose[@]}" exec -T db pg_dump -U postgres -d postgres --format=custom > "$out"
[[ -s "$out" ]]
# Check archive can be listed, not equivalent to restore verification.
"${compose[@]}" exec -T db pg_restore --list < "$out" >/dev/null
(cd "$dest" && sha256sum "$(basename "$out")" > "$(basename "$out").sha256")
trap - ERR
echo "Synthetic database archive written privately; restore into independent disposable test stack and verify. Storage objects not included."
