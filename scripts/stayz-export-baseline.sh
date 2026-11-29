#!/usr/bin/env bash
# Run after the owner configures STAYZ_SOURCE_DB_URL privately in the task environment.
# Exports schema only. Never echo connection strings or attach the private log to chat.
set +x
set -euo pipefail
umask 077
: "${STAYZ_SOURCE_DB_URL:?Configure the source database connection privately; do not paste it into chat.}"
cli="${STAYZ_SUPABASE_CLI:-supabase}"
export_dir="$(mktemp -d "${TMPDIR:-/tmp}/stayz-baseline.XXXXXXXX")"
if ! "$cli" db dump --db-url "$STAYZ_SOURCE_DB_URL" --schema public --file "$export_dir/schema.sql" >"$export_dir/private.log" 2>&1; then
  printf '%s\n' 'Schema export did not finish. Review the private local diagnostic log without exposing credentials.' >&2
  exit 1
fi
printf 'Schema-only export saved privately to %s/schema.sql\n' "$export_dir"
