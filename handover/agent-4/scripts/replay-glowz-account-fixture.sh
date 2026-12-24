#!/usr/bin/env bash
set -euo pipefail
delivery=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../agent-1/dec21" && pwd)
checkout=${1:?Pass the isolated Consumer copy with the Agent 1 Glowz patch applied}
runner=$(mktemp)
trap 'rm -f "$runner"' EXIT
test "$(grep -c 'two isolated GoTrue accounts' "$delivery/glowz.test.cjs")" = 1
sed 's/two isolated GoTrue accounts/two synthetic account IDs/' "$delivery/glowz.test.cjs" > "$runner"
printf '%s\n' '53000000-0000-4000-8000-000000000021' '53000000-0000-4000-8000-000000000022' |
  node "$runner" "$checkout"
