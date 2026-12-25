#!/usr/bin/env bash
# Use disposable detached copies only. The application patches stay local.
set -euo pipefail
p=$(cd "$(dirname "$0")/.." && pwd)
c=${HOME_CONSUMER_ROOT:?Provide a clean disposable Consumer copy}
a=${TISS_ADMIN_ROOT:?Provide a clean disposable Admin copy}
w=${WANTISS_COMMUNITY_WEB:?Provide a new absolute browser build directory}
e=${WANTISS_COMMUNITY_OUTPUT:?Provide a new absolute result directory}
test "${w:0:1}" = / && test "${e:0:1}" = / || exit 2
test ! -e "$w"
test ! -e "$e"
for repo in "$c" "$a";do
  test "$(git -C "$repo" rev-parse --abbrev-ref HEAD)" = HEAD
  git -C "$repo" diff --quiet HEAD --
done
test "$(git -C "$c" rev-parse HEAD)" = 3d391750f1d90db70de10ae52fbf565ed73b3248
test "$(git -C "$a" rev-parse HEAD)" = 77e9f4648461ac62a7b2ee7f604466f1ece62add
mkdir -p "$w" "$e"
exporter="$p/dec24/export-component-fixture.cjs"
git -C "$c" apply --index "$p"/patches/0065-*.patch
node "$exporter" "$c" "$w/control" general-community
node "$exporter" "$a" "$w/admin" general-feedback
git -C "$c" apply "$p"/patches/0091-*.patch
git -C "$a" apply "$p"/patches/0092-*.patch
# Mount the previously delivered order module without installing its host or changing navigation.
git -C "$c" apply --include=src/screens/businessSpace/GeneralMerchantOrders.tsx "$p"/patches/0075-*.patch
node "$exporter" "$c" "$w/orders" general-order-module
node "$exporter" "$c" "$w/fixed" general-community
node "$exporter" "$c" "$w/merchant" general-merchant-questions
node "$exporter" "$a" "$w/studio" stayz-bookings-editor
(cd "$c" && node_modules/.bin/eslint --max-warnings=0 src/screens/businessSpace/GeneralProductQuestions.tsx && node_modules/.bin/tsc --noEmit)
(cd "$a" && node_modules/.bin/tsc --noEmit)
WANTISS_SELLER_COPY="$e/copy.json" node --test --test-reporter=tap --test-isolation=none "$p/dec17/cms-publication.test.cjs" | tee "$e/cms.tap"
node "$p/dec25/stayz-bookings-editor-mounted.cjs" "$w/studio" "$e/copy.json" "$e" seller | tee "$e/studio.log"
WANTISS_ANSWER_CONFIRMATION=1 node "$p/dec24/general-merchant-questions-mounted.cjs" "$w/merchant" \
  "$p/evidence/general-merchant-questions/postgres-synthetic-questions.json" "$e/merchant" | tee "$e/merchant.log"
WANTISS_GENERAL_PAIRED_RESULT="$e/general-records.json" node --test --test-isolation=none --test-reporter=tap \
  --test-name-pattern='General follows one published SKU' "$p/dec24/general-commerce-paired.test.cjs" | tee "$e/paired.tap"
cmp "$e/general-records.json" "$p/evidence/dec24-evening-cross-role/general-records.json"
