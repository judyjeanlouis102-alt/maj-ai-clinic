#!/usr/bin/env bash
# No provisioning. Explicit operator confirmation is required even on an existing VM.
set -euo pipefail
if [[ $# != 4 ]]; then echo "Usage: staging-compose.sh <config|up|ps|stop> UPSTREAM_DOCKER_DIR APP_CHECKOUT PRIVATE_ENV"; exit 2; fi
action=$1; upstream=$2; app=$3; envfile=$4
[[ -f "$upstream/docker-compose.yml" && -f "$app/deploy/aws/compose.staging.yml" && -f "$envfile" ]]
# Stay on the approved upstream base. Do not print the resolved config (it contains secrets).
echo '77f09023b06e58c4bfa5ed000df0604522c36c4e3055836ddda047585dda04d8  docker-compose.yml' | (cd "$upstream" && sha256sum -c --status)
[[ $(stat -c %a "$envfile") == 600 ]] || { echo "Unsafe secret file permissions"; exit 2; }
[[ "$upstream" = /* && "$app" = /* && "$envfile" = /* ]] || { echo "Use absolute paths."; exit 2; }
[[ $(git -C "$upstream" rev-parse HEAD) == 9a003b4ac08434d9b2cdce9d024ebf3785f653ca ]] || { echo "Incorrect upstream release"; exit 2; }
git -C "$upstream" diff --quiet HEAD -- . || { echo "Tracked upstream Docker files changed; refuse."; exit 2; }
grep -Fxq "MAJ_APP_DIR=$app" "$envfile" || { echo "Unexpected app checkout"; exit 2; }
unset COMPOSE_FILE COMPOSE_PROJECT_NAME
compose=(env -i PATH="$PATH" HOME="$HOME" docker --host unix:///var/run/docker.sock compose --project-name majclinic-synthetic --env-file "$envfile" -f "$upstream/docker-compose.yml" -f "$app/deploy/aws/compose.staging.yml")
"${compose[@]}" config --quiet
case "$action" in
  config) echo "Compose schema validated (not deployed).";;
  ps) "${compose[@]}" ps;;
  stop) "${compose[@]}" stop;;
  up)
    [[ ${MAJ_SYNTHETIC_HOST_APPROVED:-} == YES ]] || { echo "Refused: operator must authorize synthetic host first."; exit 2; }
    "${compose[@]}" up -d --build --wait;;
  *) echo "Unknown action"; exit 2;;
esac
