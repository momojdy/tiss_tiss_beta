# Reproduction

Use isolated checkouts of the revisions in `BASE_REVISIONS.txt`, Node 22, and the existing locked dependencies. Consumer uses `npm ci --legacy-peer-deps --no-audit --no-fund`. Admin uses `npm ci`. Keep the CMS Admin contract as a Consumer sibling named `tiss-admin`. Admin Home parity uses the separate `HOME_CONSUMER_ROOT` input listed in the revision file. The runner preserves observed exit codes.

```sh
export WANTISS_PG_BIN=/absolute/path/to/hydrated/postgresql/17.6/bin
export GOODIES_TEST_PG_MODULE=/absolute/path/to/pg
bash handover/agent-4/scripts/run-ci-gate.sh financial "$CONSUMER" "$OUT/financial.log"
# Apply the reviewed Agent 1 candidate in the detached Consumer checkout and rerun.
bash handover/agent-4/scripts/run-ci-gate.sh cms "$CONSUMER" "$OUT/cms.log"
bash handover/agent-4/scripts/run-ci-gate.sh home "$CONSUMER" "$OUT/home.log"
bash handover/agent-4/scripts/run-ci-gate.sh purchase "$CONSUMER" "$OUT/purchase.log"
HOME_CONSUMER_ROOT="$CONSUMER_HOME_PAIR" bash handover/agent-4/scripts/run-ci-gate.sh admin "$ADMIN" "$OUT/admin.log"
```

For the earlier infrastructure, apply patches 0001 and 0002 to the Consumer checkout after checking each patch. Use the existing Expo validation workflow to build an offline Buyer web export, install the pinned local services and cache Deno 2.9.6 dependencies. The tests use synthetic fixtures and the loopback service guard in the existing runner.

```sh
node --test tests/goodies-local-cms-lifecycle.test.cjs tests/goodies-local-hydration.test.cjs tests/home-market-content-sync.test.cjs tests/qa/account-language.test.cjs tests/qa/fixture-catalogue.test.cjs
npm run test:goodies
deno test --cached-only --config supabase/functions/deno.json supabase/functions/goodies-tests/qaStripeSignatures_test.ts
node scripts/test-goodies-local-api.cjs --fulfillment-fixtures --native-bin "$WANTISS_PG_BIN" --report "$OUT/fulfillment.json"
node scripts/report-production-qa.cjs "$RUN_MANIFEST" WTX-BUSINESS-DISPATCH-V-ea1e21fd286a
WANTISS_BROWSER_CENSUS=wallet-qr timeout 300s node scripts/test-goodies-local-api.cjs --storage --browser-root "$WEB_EXPORT" --native-bin "$WANTISS_PG_BIN" --deno-bin "$DENO_NPM_BIN" --report "$OUT/wallet-qr.json"
timeout 600s node scripts/test-goodies-local-api.cjs --storage --browser-root "$WEB_EXPORT" --native-bin "$WANTISS_PG_BIN" --deno-bin "$DENO_NPM_BIN" --report "$OUT/full-api.json"
```

Use the npm Deno launcher for the original shutdown reproduction. Run each command separately and record its exit status. The nine Goodies examples use stable IDs and preserve cross-role order ID, amount, payment state, and fulfilment state in the same disposable database. See the checked [sample coverage result](history/wp07-targeted-coverage.json). The native smoke scripts use the synthetic loopback Auth stub and require a compatible installed, signed app before recording product acceptance.


## December 17 additions

Apply patch 0003 after patch 0001. Patch 0004 is generated against the historical Admin CI pin. Regenerate with `node scripts/sync-goodies-cms-catalog.cjs "$ADMIN"` in the intended Consumer checkout before Agent 5 reviews the current paired delta.

```sh
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test handover/agent-4/scripts/wallet-lifecycle.native.test.cjs
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROMIUM="$CHROMIUM" \
  node handover/agent-4/scripts/wallet-provider-preview.cjs "$WEB_EXPORT" "$OUT/provider-preview"
```

Use Agent 3’s [mounted browser procedure](../agent-3/scripts/README.md) with the recorded export, `VISUAL_CASE=wallet VISUAL_MODE=light` and `VISUAL_CASE=guide VISUAL_MODE=dark`. The mounted provider preview reuses that intercepted Auth fixture. PostgreSQL fixture records are created and destroyed per run. Browser form, favorite, schedule and remittance values are local preview data for the placeholder register. The previous nine operational Goodies fixtures keep their existing IDs and isolated cleanup contract.
