#!/usr/bin/env bash
set -euo pipefail
if (( $# != 3 )); then
  printf 'Usage: %s gate detached-checkout evidence-file\n' "$0" >&2
  exit 2
fi
gate=$1
checkout=$(realpath "$2")
evidence=$(realpath -m "$3")
mkdir -p "$(dirname "$evidence")"
cd "$checkout"
printf 'Revision %s\n' "$(git rev-parse HEAD)" > "$evidence"
printf 'Node %s\n' "$(node --version)" >> "$evidence"
workflow_commands() {
  local workflow=$1
  local file=$2
  local command
  command=$(sed -n "\\|run: node --test tests/$file|s/^ *run: //p" "$workflow")
  if [[ -z "$command" ]]; then
    printf 'Workflow command missing in %s\n' "$workflow" >&2
    return 2
  fi
  bash -c "$command"
}
run_gate() {
  case "$gate" in
    financial)
      node scripts/test-goodies-settlement-postgres.cjs --native-bin "${WANTISS_PG_BIN:?Set native PostgreSQL 17.6 bin directory}" --shared-bill --reaudit ;;
    cms) node scripts/check-goodies-cms.cjs ;;
    home) workflow_commands .github/workflows/typecheck-and-build.yml main-home-refactor.test.cjs ;;
    purchase) node --test --test-name-pattern='WTX-TB-001' tests/home-design-preview.test.cjs ;;
    admin)
      export HOME_CONSUMER_ROOT="${HOME_CONSUMER_ROOT:?Set the absolute Consumer Home parity checkout}"
      workflow_commands .github/workflows/admin-validation.yml home-market-entry.test.cjs ;;
    *) printf 'Unknown gate %s\n' "$gate" >&2; return 2 ;;
  esac
}
status=0
(run_gate) >> "$evidence" 2>&1 || status=$?
printf '\nExit code: %s\n' "$status" >> "$evidence"
exit "$status"
