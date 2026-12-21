#!/usr/bin/env bash
set -euo pipefail
export WANTISS_CONSUMER_ROOT=$PWD
h=handover/agent-1
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
cp -R "$h"/{delivery3,next,dec17} "$stage/"
cp supabase/migrations/20261217071220_* "$stage/dec17/wallet/wallet-activity-cursor.unversioned.sql"
cp supabase/migrations/20261217134401_* "$stage/next/money-request/quote-lock.unversioned.sql"
cp supabase/migrations/20261217134402_* "$stage/next/wallet/money-request-review.unversioned.sql"
sed -i "s/await pending,'40001'/await pending,'PT409'/" "$stage/next/money-request/test-quote-lock.cjs"
node --test tests/qa/wallet-activity-page.test.cjs "$stage/next/money-request/test-quote-lock.cjs" "$stage/next/wallet/test-money-request-review.cjs"
bash "$stage/dec17/wallet/test-cursor.sh" "$PWD"
