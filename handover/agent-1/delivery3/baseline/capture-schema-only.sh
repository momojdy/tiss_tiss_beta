#!/usr/bin/env bash
set -euo pipefail
umask 077

if [ "$#" -ne 1 ]; then
  echo 'Usage: capture-schema-only.sh NEW_OUTPUT_DIRECTORY' >&2
  exit 2
fi
out=$1
script_root=$(cd "$(dirname "$0")" && pwd -P)
capture_psql=${WANTISS_CAPTURE_PSQL:-psql}
capture_pg_dump=${WANTISS_CAPTURE_PG_DUMP:-pg_dump}
# Client binaries use the operator's existing read-only libpq service settings.
# This command does not accept or print a database URL.
export PGOPTIONS="${PGOPTIONS:-} -c default_transaction_read_only=on"
mode=$("$capture_psql" -X --no-password -At -v ON_ERROR_STOP=1 -c 'show transaction_read_only')
if [ "$mode" != on ]; then
  echo 'Schema capture requires a read-only database session.' >&2
  exit 1
fi

mkdir -m 700 -- "$out"
"$capture_pg_dump" --no-password --schema-only --format=custom --strict-names \
  --schema=public --schema=private --schema=stayz_private --schema=wantiss_discovery_private \
  > "$out/application-schema.dump"
"$capture_psql" -X --no-password -qAt -v ON_ERROR_STOP=1 \
  < "$script_root/catalog.sql" > "$out/application-and-platform-catalog.json"
(
  cd "$out"
  sha256sum application-schema.dump application-and-platform-catalog.json > SHA256SUMS
  sha256sum -c --quiet SHA256SUMS
)
