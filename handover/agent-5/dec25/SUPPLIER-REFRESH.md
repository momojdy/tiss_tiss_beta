# General supplier refresh

[Consumer 0088](../patches/0088-consumer-general-supplier-refresh.patch) and [Admin 0089](../patches/0089-admin-general-supplier-refresh-copy.patch) are application candidates. Agent 2 owns integration. The [original and corrected browser run](../evidence/dec25-supplier-refresh/paired.tap) covers the Supplier tab of the existing merchant editor. The original screen reported queued after an empty reply with no reservation. The candidate shows an unconfirmed state until it can verify the exact job.

## Scope and dependencies

* Consumer ca7704d62332dd5d5f09bef895937aace6181af7 with the prepared series below. The minimal 0042 → 0083 → 0088 apply sequence passed against 43e96fcab081f91345d61fb8a89b8e07f2efdff6. No application delta through be29af53b3db6644bc66e3d72e92e2e3571f404f. Keep the editor remount key from 0083.
* Admin b4ee0de3043e7792a028d555a5224da727d1ffd3 plus 0087 for the mounted copy candidate. 0089 also applies directly on 77e9f4648461ac62a7b2ee7f604466f1ece62add where 0087 landed. Do not apply 0087 again on that revision. Publish translations only after language and editorial approval.
* The scoped call to wantiss_import_start_refresh uses the existing business, draft and operation UUID. Bind a new job to General, the exact draft, supplier platform and product and a known state. Exclude the original import job. Once a receipt is bound, subsequent checks call wantiss_import_list_jobs read-only. Require a single exact match in the latest 100 jobs. If it falls outside the window, use Supplier imports to investigate. The editor withholds confirmation. No new job or read permissions.
* A lost or invalid start reply keeps the same key for retries in the open form. Closing, revision changes or account and role changes end that scope. Check outstanding imports before a new attempt. A definitive server limit response remains visible. A ready job prompts reopening to review the refreshed draft. Supplier estimates do not establish sale price or stock.
* The [fixture receipt](../evidence/dec25-supplier-refresh/supplier-receipt.json) pairs the merchant job with wantiss_import_admin_jobs. Job UUIDs are allocated per run. Business 1710 and draft 1814 are stable synthetic IDs. A cached import counts toward the fixture attempt limit of three. Cancellation releases reserved quota. The next deliberate start gets a new key and the limit denies a fourth attempt. Workspace revocation prevents a stale response from continuing to list jobs. Includes foreign-user and staff boundary denials. Browser transport is intercepted into disposable PostgreSQL with synthetic identities. No provider dispatch, real Auth session, payment, inventory change or hosted activation.

## Reproduce in disposable copies

Start at the current handover root of Consumer. Use two clean detached checkouts at ca7704d6 and b4ee0de with dependencies installed. Export HOME_CONSUMER_ROOT and TISS_ADMIN_ROOT pointing to these copies. Use Node with native test isolation flags, Python 3, Playwright on NODE_PATH, CHROMIUM set to the local executable, WANTISS_PGLITE_MODULE, WANTISS_NATIVE_PG_BIN for PostgreSQL 17 and WANTISS_PG_CLIENT for pg. No project secrets are needed.

```bash
set -eu
p="$PWD/handover/agent-5"
out=$(mktemp -d)
c=$HOME_CONSUMER_ROOT
a=$TISS_ADMIN_ROOT
bash "$p/dec24/prepare-evening-series.sh" --apply --defer-0066
for n in 0068 0071 0074 0075 0077 0079 0083 0084; do
  git -C "$c" apply "$p"/patches/"$n"-*.patch
done
python3 "$p/dec25/prepare-product-review.py" "$c" > "$out/review.patch"
git -C "$c" apply "$out/review.patch"
git -C "$c" apply "$p"/patches/0086-*.patch
git -C "$a" apply "$p"/patches/0087-*.patch
export WANTISS_REFRESH_BASELINE="$out/control" WANTISS_REFRESH_CANDIDATE="$out/fixed"
node "$p/dec24/export-component-fixture.cjs" "$c" "$WANTISS_REFRESH_BASELINE" general-refresh
git -C "$c" apply "$p"/patches/0088-*.patch
git -C "$a" apply "$p"/patches/0089-*.patch
suite() { node --test --test-reporter=tap --test-isolation=none "$@"; }
suite "$p/dec21/general-import-jobs.test.cjs"
(cd "$c" && suite tests/{merchant-product-editor,general-batch-publication,general-draft-recovery}.test.cjs)
(cd "$a" && node_modules/.bin/tsc --noEmit)
(cd "$c" && node_modules/.bin/tsc --noEmit && node_modules/.bin/eslint src/screens/businessSpace/{GeneralProductsWorkspace.tsx,generalImportJobs.ts})
WANTISS_OPERATOR_COPY="$out/operators.json" WANTISS_SUPPLIER_COPY="$out/copy.json" suite "$p/dec17/cms-publication.test.cjs"
node "$p/dec24/export-component-fixture.cjs" "$a" "$out/studio" stayz-bookings-editor
node "$p/dec25/stayz-bookings-editor-mounted.cjs" "$out/studio" "$out/copy.json" "$out" supplier
node "$p/dec24/export-component-fixture.cjs" "$c" "$WANTISS_REFRESH_CANDIDATE" general-refresh
WANTISS_REFRESH_RESULTS="$out" suite --test-name-pattern='scoped supplier refresh' "$p/dec24/general-commerce-paired.test.cjs"
```

[Results](../evidence/dec25-supplier-refresh). Import 5/5, editor 14/14, CMS 14 passed and seven unrelated cases skipped, mounted supplier case passed, both TypeScript checks passed. Scoped ESLint had three existing warnings. Consumer used available Expo 58.1.4 against requested 58.1.5. Admin used 58.0.26. The copy test publishes in isolated SQL, verifies all five locales, and rolls back an attempted replacement. The mounted French and Simplified Chinese editor reads use the published fixture and verify no publisher controls for the editor. Editorial approval cannot be inferred from synthetic locale markers. Agent 4 should rerun at the actual application pair with real isolated role sessions.

## Separate Admin integration receipt

[77e9f46](https://github.com/momojdy/tiss-admin/commit/77e9f4648461ac62a7b2ee7f604466f1ece62add) includes 0087. Exact reverse check, both hosted checks and the [four-record mounted replay](../evidence/dec25-supplier-refresh/integrated-admin) passed. Repeat the [hybrid run](HYBRID.md) with this Admin revision and skip 0087 application. The Consumer side still used b3f61dcaef5c62ac248ade5e05b0a0605ed6a6c7 plus 0086. The replay used fixture grants and staff projections. No staff approval, routing or full operator acceptance follows from this result.
