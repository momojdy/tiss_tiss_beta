#!/usr/bin/env bash
# Run with a clean disposable Admin tree and an existing 0086 + 0090 Consumer web export.
set -euo pipefail
p=$(cd "$(dirname "$0")/.." && pwd)
a=${TISS_ADMIN_ROOT:?Set a disposable Admin checkout}
consumer=${OPERATOR_WEB:?Set an absolute path to the patched operator-workspace export}
out=${RESULTS:?Set a fresh absolute results path}
[[ "$out" = /* && ! -e "$out" && "$consumer" = /* && -f "$consumer/index.html" ]]
test "$(git -C "$a" rev-parse --abbrev-ref HEAD)" = HEAD
test "$(git -C "$a" rev-parse HEAD)" = 77e9f4648461ac62a7b2ee7f604466f1ece62add
git -C "$a" diff --quiet HEAD --
mkdir -p "$out/paired"
exporter="$p/dec24/export-component-fixture.cjs"
node "$exporter" "$a" "$out/control" operator-review
node "$p/dec25/staff-operator-mounted.cjs" "$out/control" "$out" control | tee "$out/control.log"
git -C "$a" apply --whitespace=error "$p"/patches/0094-*.patch
(cd "$a" && node_modules/.bin/tsc --noEmit &&
  node --test --test-reporter=tap --test-isolation=none tests/{access,auth-routing,auth-transport}.test.cjs) | tee "$out/permissions.tap"
node "$exporter" "$a" "$out/fixed" operator-review
node "$p/dec25/staff-operator-mounted.cjs" "$out/fixed" "$out" fixed | tee "$out/fixed.log"
cp "$p/evidence/dec25-hybrid/copy.json" "$out/paired/"
WANTISS_OPERATOR_REFRESH=fixed node "$p/dec25/hybrid-mounted.cjs" "$consumer" "$out/fixed" "$out/paired" | tee "$out/paired.log"
cmp "$p/evidence/dec25-hybrid/scoped-records.json" "$out/paired/scoped-records.json"
