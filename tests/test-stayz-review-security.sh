#!/usr/bin/env bash
# Isolated PostgreSQL test. Never points at a Supabase project or existing database.
set -euo pipefail
cd "$(dirname "$0")/.."
container="stayz-review-test-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$container" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
ready=false
for attempt in {1..100}; do
  if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=true; break; fi
  sleep 0.2
done
if [ "$ready" != true ]; then echo 'PostgreSQL did not become ready' >&2; exit 1; fi
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-review-schema.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < supabase/migrations/20261129015133_stayz_review_photo_security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-review-security.sql
