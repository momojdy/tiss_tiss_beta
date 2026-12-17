#!/usr/bin/env bash
set -euo pipefail
repo=${1:?Pass an isolated checkout of the Consumer repository}
image=postgres:17.6-alpine@sha256:ef257d85f76e48da1c64832459b59fcaba1a4dac97bf5d7450c77753542eee94
container=wantiss-goodies-settlement-agent1-$$
docker_cmd=(docker --host=unix:///var/run/docker.sock)
cleanup() {
  local status=$?
  trap - EXIT
  "${docker_cmd[@]}" rm -fv "$container" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT
"${docker_cmd[@]}" run --name "$container" --network none -e POSTGRES_HOST_AUTH_METHOD=trust -d "$image" >/dev/null
cd "$repo"
printf 'Node %s\n' "$(node --version)"
node scripts/test-goodies-settlement-postgres.cjs --container "$container" --shared-bill --reaudit
