#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
container="stayz-booking-test-$$"
trap 'docker rm -f "$container" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$container" -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
ready=false
for attempt in {1..100}; do
 if docker exec "$container" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then ready=true; break; fi
 sleep 0.2
done
if [ "$ready" != true ]; then exit 1; fi
for source in tests/fixtures/stayz-review-schema.sql tests/fixtures/stayz-booking-schema.sql supabase/migrations/20261129015133_stayz_review_photo_security.sql supabase/migrations/20261129015217_stayz_transactional_booking_workflows.sql tests/stayz-booking-security.sql; do
 docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < "$source"
done
python3 tests/stayz-booking-concurrency.py "$container"
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113004216_stayz_canonical_property_management.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-property-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113011548_stayz_property_conversations.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-chat-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113012507_stayz_quoted_booking_adjustments.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-adjustment-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113092522_stayz_admin_operations_and_support.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-operations-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113092918_stayz_promotions.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-promotion-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261113094313_stayz_review_photo_retention.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-photo-retention-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-production-regressions.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-admin-pagination-security.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-merchant-pagination-security.sql

docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/fixtures/stayz-release-stages/20261128173312_stayz_room_type_inventory.sql
docker exec -i "$container" psql -U postgres -v ON_ERROR_STOP=1 < tests/stayz-room-security.sql
python3 tests/stayz-room-concurrency.py "$container"
