#!/usr/bin/env bash
set -euo pipefail
p=$(cd "$(dirname "$0")/.." && pwd)
c=${HOME_CONSUMER_ROOT:?Provide detached Consumer with project dependencies}
x=${RESULTS:?Set a new absolute directory}
[[ "$x" = /* && ! -e "$x" ]]
test "$(git -C "$c" rev-parse HEAD)" = 4b970450ba47d90ee2bd0d706dd6488f0355d027
test "$(git -C "$c" rev-parse --abbrev-ref HEAD)" = HEAD
git -C "$c" diff --quiet HEAD --
mkdir -p "$x"
for n in 0083 0084 0085;do git -C "$c" apply -C1 "$p"/patches/"$n"-*.patch;done
exporter="$p/dec24/export-component-fixture.cjs"
node "$exporter" "$c" "$x/control" general-selling-markets
git -C "$c" apply "$p"/patches/0096-*.patch
(cd "$c" && node_modules/.bin/tsc --noEmit &&
 node_modules/.bin/eslint src/screens/businessSpace/{GeneralProductsWorkspace.tsx,generalSavedInventory.ts} &&
 node --test --test-isolation=none --test-reporter=tap tests/general-{batch-publication,quantity-pricing}.test.cjs)
node "$exporter" "$c" "$x/fixed" general-selling-markets
node "$p/dec25/inventory-mounted.cjs" "$x/control" "$x/fixed" "$x"
WANTISS_GENERAL_DEC25=1 WANTISS_INVENTORY_TEST=1 node --test --test-reporter=tap --test-isolation=none --test-name-pattern='refreshed General publication' "$p/dec24/general-commerce-paired.test.cjs"
