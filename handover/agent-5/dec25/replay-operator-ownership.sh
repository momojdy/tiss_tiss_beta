#!/usr/bin/env bash
# Use disposable, clean detached trees with dependencies installed.
set -euo pipefail
p=$(cd "$(dirname "$0")/.." && pwd)
c=${HOME_CONSUMER_ROOT:?Provide a clean Consumer checkout}
a=${TISS_ADMIN_ROOT:?Provide a clean Admin checkout}
out=${RESULTS:?Provide a fresh absolute path}
[[ "$out" = /* && ! -e "$out" ]]
test "$(git -C "$c" rev-parse HEAD)" = d1853a88bfed644312c110e9bf447f21f16e7032
test "$(git -C "$a" rev-parse HEAD)" = 77e9f4648461ac62a7b2ee7f604466f1ece62add
for tree in "$c" "$a"; do
  test "$(git -C "$tree" rev-parse --abbrev-ref HEAD)" = HEAD
  git -C "$tree" diff --quiet HEAD --
done
mkdir -p "$out/control"
exporter="$p/dec24/export-component-fixture.cjs"
for patch in 0086 0090;do git -C "$c" apply --whitespace=error "$p"/patches/"$patch"-*.patch;done
node "$exporter" "$c" "$out/before" operator-workspace
git -C "$c" apply --whitespace=error "$p"/patches/0095-*.patch
(cd "$c" && node_modules/.bin/eslint --max-warnings=0 src/screens/operators && node_modules/.bin/tsc --noEmit)
node "$exporter" "$c" "$out/after" operator-workspace
OPERATOR_WEB="$out/after" WANTISS_OPERATOR_OWNERSHIP=fixed RESULTS="$out/staff" bash "$p/dec25/replay-staff-refresh.sh"
cp "$p/evidence/dec25-hybrid/copy.json" "$out/control/"
WANTISS_OPERATOR_REFRESH=fixed WANTISS_OPERATOR_OWNERSHIP=control node "$p/dec25/hybrid-mounted.cjs" "$out/before" "$out/staff/fixed" "$out/control" | tee "$out/control.log"
cmp "$out/control/scoped-records.json" "$out/staff/paired/scoped-records.json"
echo 'PASS both runs match the four original drafts and ten audit entries'
