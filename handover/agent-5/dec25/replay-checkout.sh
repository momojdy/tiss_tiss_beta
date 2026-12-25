#!/usr/bin/env bash
# Run after replay-community.sh, keeping its web exports. Only disposable checkouts.
set -euo pipefail
p=$(cd "$(dirname "$0")/.." && pwd)
c=${HOME_CONSUMER_ROOT:?Set the separate Buyer checkout}
w=${WANTISS_COMMUNITY_WEB:?Keep the four previous mounted component exports}
scratch=${WANTISS_BUYER_BUILDS:?Use an absolute scratch path}
out=${WANTISS_COMMUNITY_OUTPUT:?Use a fresh absolute result directory}
[[ $scratch = /* && $out = /* && ! -e "$out" ]]
for part in fixed control orders admin; do test -f "$w/$part/index.html";done
test "$(git -C "$c" rev-parse --abbrev-ref HEAD)" = HEAD
test "$(git -C "$c" rev-parse HEAD)" = 2eb63e883bc8fe2dd074e16dadfbdaffac0603a2
mkdir -p "$scratch" "$out"
cp "$p/evidence/dec25-community/copy.json" "$out/"
patch=("$p"/patches/0093-*.patch)
if [[ ${1:-} == --reuse-builds ]];then
  git -C "$c" apply --reverse --check "${patch[0]}"
  test -f "$scratch/before/index.html"
  test -f "$scratch/after/index.html"
else
  test $# = 0
  git -C "$c" diff --quiet HEAD --
  test ! -e "$scratch/before"
  test ! -e "$scratch/after"
  node "$p/dec24/export-component-fixture.cjs" "$c" "$scratch/before" general-buyer
  git -C "$c" apply "${patch[0]}"
  node "$p/dec24/export-component-fixture.cjs" "$c" "$scratch/after" general-buyer
  (cd "$c" && node_modules/.bin/eslint src/lib/generalCommerce.ts && node_modules/.bin/tsc --noEmit)
fi
suite(){ node --test --test-reporter=tap --test-isolation=none "$@"; }
suite "$p/dec25/checkout-receipt.test.cjs" | tee "$out/adapters.tap"
(cd "$c" && suite tests/{general-home-polish,general-import-phase4-8,general-favs-service-completion,general-shopping-nonpayment}.test.cjs) | tee "$out/related.tap"
export WANTISS_GENERAL_PAIRED_RESULT="$out/general-records.json"
for mode in web control pickup fixed;do
  export WANTISS_BUYER_MODE="$mode"
  case "$mode" in
    web|control) export WANTISS_BUYER_WEB="$scratch/before" ;;
    *) export WANTISS_BUYER_WEB="$scratch/after" ;;
  esac
  suite --test-name-pattern='General follows one published SKU' "$p/dec24/general-commerce-paired.test.cjs" | tee "$out/$mode.tap"
done
cmp "$out/general-records.json" "$p/evidence/dec24-evening-cross-role/general-records.json"
cmp "$out/receipt.json" "$p/evidence/dec25-community/receipt.json"
echo 'PASS both original identity manifests match'
