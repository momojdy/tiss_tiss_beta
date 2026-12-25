#!/usr/bin/env bash
set -euo pipefail
# Run from Consumer with the published handover. Use detached checkouts with 0086 and 0087 applied.
p=$(cd "$(dirname "$0")/.." && pwd)
c=${HOME_CONSUMER_ROOT:?Set a patched Consumer checkout}
a=${TISS_ADMIN_ROOT:?Set a patched Admin checkout}
out=${RESULTS:?Set an absolute scratch results directory}
test "${out:0:1}" = /
mkdir -p "$out"
test ! -e "$out/copy.json"
export WANTISS_OPERATOR_COPY="$out/copy.json"
git -C "$c" apply --reverse --check "$p"/patches/0086-*.patch
git -C "$a" apply --reverse --check "$p"/patches/0087-*.patch
(cd "$c" && node_modules/.bin/tsc --noEmit && node_modules/.bin/eslint src/screens/operators)
(cd "$a" && node_modules/.bin/tsc --noEmit)
node --test --test-isolation=none --test-reporter=tap "$p/dec17/cms-publication.test.cjs" | tee "$out/cms.tap"
for program in api glowz gatherz; do
  node "$p/../agent-1/dec25/evening/$program.cjs" | tee "$out/$program.log"
done
exporter="$p/dec24/export-component-fixture.cjs"
node "$exporter" "$c" "$out/consumer-web" operator-workspace
node "$exporter" "$a" "$out/admin-web" operator-review
node "$exporter" "$a" "$out/editor-web" stayz-bookings-editor
node "$p/dec25/hybrid-mounted.cjs" "$out/consumer-web" "$out/admin-web" "$out" | tee "$out/hybrid.log"
node "$p/dec25/stayz-bookings-editor-mounted.cjs" "$out/editor-web" "$out/copy.json" "$out" operator | tee "$out/editor.log"
