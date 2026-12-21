#!/usr/bin/env bash
set -euo pipefail
root=${WANTISS_CONSUMER_ROOT:?Point to a disposable Consumer checkout with the account patch applied}
cli=(docker --host=unix:///var/run/docker.sock)
db=glowz-local-$$
auth=$db-auth
sink=$db-client
cleanup(){ "${cli[@]}" rm -fv "$auth" "$sink" "$db" >/dev/null 2>&1 || true; }
trap cleanup EXIT
"${cli[@]}" run -d --network none --name "$db" -e POSTGRES_HOST_AUTH_METHOD=trust   postgres:17.6-bookworm@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3 >/dev/null
for _ in $(seq 1 60); do
  if "${cli[@]}" exec "$db" pg_isready -q -U postgres -h 127.0.0.1; then break; fi
  sleep 0.25
done
"${cli[@]}" exec "$db" psql -U postgres -v ON_ERROR_STOP=1 -qc "create schema auth;create role anon;create role authenticated;create role service_role"
"${cli[@]}" run -d --network container:"$db" --name "$auth"   -e GOTRUE_API_HOST=127.0.0.1 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:9999   -e GOTRUE_DB_DRIVER=postgres -e 'GOTRUE_DB_DATABASE_URL=postgres://postgres@127.0.0.1/postgres?search_path=auth'   -e GOTRUE_SITE_URL=http://127.0.0.1:9999 -e GOTRUE_JWT_SECRET="$(openssl rand -hex 32)"   -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated   -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true   supabase/gotrue:v2.197.0@sha256:1736a63078f5922b198c4cbe50f80ab9a2d3b54fe8b7b6cfb2e9dc5dbbc12c6b >/dev/null
"${cli[@]}" run -d --network container:"$db" --name "$sink" --entrypoint /bin/busybox   haproxy:3.2-alpine@sha256:7816a9801a6846b912bc37e48529808e2fa87c3c47992441940f68e393ebcfeb sleep 180 >/dev/null
get=("${cli[@]}" exec "$sink" /bin/busybox wget -Y off -q -T 3 -O -)
for _ in $(seq 1 60); do
  if "${get[@]}" http://127.0.0.1:9999/health >/dev/null; then break; fi
  sleep 0.25
done
for person in first second; do
  payload=$(jq -nc --arg email "$person@example.com" --arg password "$(openssl rand -hex 18)" '{email:$email,password:$password}')
  "${get[@]}" --header='Content-Type: application/json' --post-data="$payload" http://127.0.0.1:9999/signup     | jq -er 'select(.access_token and .user.role=="authenticated")|.user.id'
done | node "$(dirname "$0")/glowz.test.cjs" "$root"
