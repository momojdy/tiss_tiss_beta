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

## Latest database and mounted verification

Use the current synthetic source contracts in the pinned Consumer checkout. Each native test starts its own socket-only PostgreSQL 17.6 cluster. The cursor adapter reuses Agent 1’s checked SQL and rollback in the original order after the Docker preflight exhausted container storage.

```sh
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test \
  handover/agent-4/scripts/wallet-cursor.native.test.cjs \
  handover/agent-4/scripts/member-creator.native.test.cjs

deno test --frozen --allow-read --allow-env --config supabase/functions/deno.json \
  supabase/functions/goodies-tests/wishGifting_test.ts \
  supabase/functions/goodies-tests/qaStripeSignatures_test.ts
```

For the Consumer CMS repair, pair the checked Admin catalogue revision in patch 0005 and apply patch 0006 after patch 0001. Run `node scripts/check-goodies-cms.cjs && node scripts/run-goodies-tests.cjs`. The candidate address and reviewer fixtures execute the current helpers through their synthetic Supabase transport. Agent 2’s integrated files in `1b90551` supersede these older patch files. It checks staff-independent Buyer ownership, persistence inputs, safe error text and the account switch during a blocked write.

Konsoliss integration uses the tracked generator at `f4a4ff5f1fc3fc09c7790d1f2c31d0be53c7178a`. Run the Admin validation source synchronization from the checked Consumer checkout with `KONSOLISS_ADMIN_ROOT` pointing to the Admin checkout. Verify the manifest with `KONSOLISS_CONSUMER_ROOT` set when running `node tests/konsoliss.test.cjs` from Admin.

For the current cross-role fixture, apply patch 0007 to Consumer `15039ebe` after `git apply --check`. Use Admin `acf946d` as the Consumer sibling named `tiss-admin` and run `node scripts/audit-goodies-reproductions.cjs`. For a targeted stable-ID report run `node scripts/report-production-qa.cjs handover/agent-4/manifests/wallet-qa-runs.json WTX-WALLET-C-50e5a26cfd12-5`.

## Integrated December 17 checkpoint

Reproduce the integrated managed-copy and Wallet cursor checks on `ef71614`. Use the paired Admin catalogue checked out as `tiss-admin`. Run the intercepted browser checks on the Chromium export from `15039ebe`. Use `fd976fb` for the sourced canonical matrix after Agent 2 integrated the payment guard.

```sh
node scripts/audit-goodies-reproductions.cjs
node --test tests/qa/wallet-activity-page.test.cjs
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROMIUM="$CHROMIUM" \
  node handover/agent-4/scripts/wallet-transfer-confirmation.cjs "$WEB_EXPORT" "$OUT/transfer"
```

For Expo Doctor, check and apply patch 0008 in an isolated copy. Run `npm ci --legacy-peer-deps --no-audit --no-fund` and the pinned hosted Expo workflow Doctor step. A clean dependency directory is required for the native dependency deduplication check.

Use the same pinned web export and Browser fixture to reproduce the Wallet receiving QR navigation. Run the real scoped `wallet-qr` local API scenario from the earlier command block after applying patch 0009 and supplying the authorized isolated Wallet schema.

```sh
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROMIUM="$CHROMIUM" \
  node handover/agent-4/scripts/wallet-receiving-qr.cjs "$WEB_EXPORT"
```

To repeat the integrated Gift, Creator and Connections tests at `b752272`, compare the three tracked migration files numbered `20261217074213`–`20261217074215` with Agent 1's matching unversioned SQL before running the preserved commands.

```sh
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test --test-concurrency 1 \
  handover/agent-1/dec17/gifts/test-gift-deadline.cjs \
  handover/agent-1/dec17/creator/test-creator-draft-ownership.cjs \
  handover/agent-1/dec17/social/test-member-connections.cjs \
  handover/agent-4/scripts/member-creator.native.test.cjs
```

The [toolchain receipt](evidence/toolchain-dec17.log) records the locally queried versions. The existing development-build workflow emits an ARM64 debug APK. For this Linux environment, installed acceptance needs an available ARM64 device or a matching x86_64 development build and a runner with emulator acceleration. Verify the APK signature and ABI before install, point the app and native flows at a loopback fixture, and record the installation, launch, test exit codes and screenshots separately.

For the paired QA and Wallet regression at `837cce4`, reuse Agent 1’s Wallet contract and account-control tests alongside the lifecycle runner. Their Wallet operation SQL is executed only in a disposable cluster.

```sh
node --test tests/qa/*.test.cjs
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test --test-concurrency 1 \
  handover/agent-1/dec17/wallet/wallet-contracts.native.test.cjs \
  handover/agent-1/dec17/wallet/wallet-account-controls.native.test.cjs \
  handover/agent-4/scripts/wallet-lifecycle.native.test.cjs
```

## Next QA checkpoint

Reproduce TypeScript at `f1b3e9f6d7cc`. In a separate detached checkout of `5d3acf4ff1a2`, validate the reviewed Agent 3 patch and rerun the original gates. Use the pinned sibling Admin CMS checkout in the existing Expo workflow.

```sh
git apply --check handover/agent-3/patches/0005-skin-archive-jsx-call.patch
git apply handover/agent-3/patches/0005-skin-archive-jsx-call.patch
npx tsc --noEmit
npm run lint
npm run check:goodies-cms
npm run test:goodies
npm run test:goodies-cross-role
node --experimental-strip-types --test tests/general-import-phase2.test.cjs tests/general-import-phase3.test.cjs
node --test tests/stayz-buyer-discovery.test.cjs tests/stayz-vendor-discovery-status.test.cjs
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test handover/agent-4/scripts/stayz-publication.native.test.cjs
node scripts/report-production-qa.cjs handover/agent-4/manifests/feature-acceptance-next.json WTX-STAYZ-C-adec2027245c
```

For the fresh Expo export use the offline verification settings from `.github/workflows/expo-validation.yml`. Run the earlier full API command with that export and the pinned local containers. The tests use real local GoTrue, PostgREST and Storage and require disk space for the runtime, database restore and container writable layers. On the current executor, Docker failed before assertions.

The mounted follow-up uses the new local export and Consumer `293c3ea` with patch 0005. Use the existing Playwright dependency and Chromium.

```sh
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROME_BIN="$CHROMIUM" \
  node scripts/check-auth-census-browser.cjs "$WEB_EXPORT" "$OUT/buyer"
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROME_BIN="$CHROMIUM" \
  node scripts/check-auth-census-browser.cjs "$WEB_EXPORT" "$OUT/business" --business-space
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROMIUM="$CHROMIUM" VISUAL_FEATURE=goodies \
  node handover/agent-3/scripts/feature-visual.cjs "$WEB_EXPORT" "$OUT/goodies"
NODE_PATH="$PLAYWRIGHT_NODE_MODULES" CHROMIUM="$CHROMIUM" VISUAL_FEATURE=stayz \
  node handover/agent-3/scripts/feature-visual.cjs "$WEB_EXPORT" "$OUT/stayz"
WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" \
  WANTISS_CONSUMER_ROOT="$CONSUMER" node --test handover/agent-4/scripts/general-import-boundary.native.test.cjs
```

Run the General SQL through the harness. It creates socket-only PostgreSQL and deterministic users before loading the migrations and running the existing rollback and role suites.
