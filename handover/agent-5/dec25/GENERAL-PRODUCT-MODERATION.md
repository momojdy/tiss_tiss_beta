# General product moderation receipts

[Admin patch 0082](../patches/0082-admin-general-product-review-receipts.patch) binds General → Import → Moderation decisions to the active staff member and queue page. The baseline reported “Product review saved” for a missing response. The candidate requires the expected state returned by the existing decision RPC and rereads the queue before reporting success. A malformed or uncertain response clears the old confirmation and requires a fresh review. Approval still requires the current private photos to finish loading.

Consumer reference `aac450d85705126843ed91626273bdaaa8d611f7`. Admin base `125c54b151617f8c47b25a40956e88ff898afde0`. This patch is independent of 0081, the existing General merchant series and the separate Admin feedback and translation tools.

| Surface | Authority |
| --- | --- |
| Tiss Admin | Existing Import mount `WTX-ADMIN-GENERAL-IMPORT-A-ba2295548c5e`. `wantiss_general_admin_review_queue` requires `importer.moderation.review:view`. `wantiss_general_admin_decide` requires manage permission and checks the submitted review and draft revision server-side. The existing photo function authorizes each private review and returns signed Storage URLs. The candidate checks the photo response before display. |
| Business Space | The merchant submits through the existing product editor and reads the exact saved draft, status and staff reason. Approval proceeds through the existing merchant publication gate. |
| Buyer | The existing catalogue and market rules control public visibility. The native fixture approved, published and then read the same SKU, price and media identity. |
| CMS | Review instructions and retry messages are presentation. Supplier facts, media rights attestations, product records, prices, staff permissions and moderation decisions stay in their existing records. |

## Verification

- Disposable PostgreSQL matched the submitted review, draft and media UUIDs. The nested rejection rehearsal gave the merchant the same audit reason and then rolled back. The subsequent approval returned the existing status receipt, left the pending queue, reached the merchant draft and published through the established isolated gate. A repeated identical approval was idempotent. A merchant could neither decide the review nor obtain its private photo projection. [Native results](../evidence/dec25-general-review/native.tap) · [Synthetic review](../evidence/dec25-general-review/review-fixture.json)
- Chromium mounted the existing General Admin component and reproduced false success on the baseline. The candidate rejected malformed queue rows, duplicate photo IDs, the wrong decision status and a stale queue. The valid decision removed the exact review. A form with a revoked manage grant made no request, and a late old-staff response did not refresh the replacement staff queue. The mounted media transport used a synthetic image. [Baseline](../evidence/dec25-general-review/mounted-baseline.log) · [Mounted receipt](../evidence/dec25-general-review/mounted.json) · [Screen capture](../evidence/dec25-general-review/general-product-review-confirmed.png)
- Tiss Admin TypeScript and all eight General importer contract checks passed. The web fixture used the pinned Admin Expo 58.0.26. [Static checks](../evidence/dec25-general-review/static.log) · [Scoped tests](../evidence/dec25-general-review/general-focused.tap)

## Reproduce

Use clean detached checkouts at the recorded bases. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, `NODE_PATH`, `CHROMIUM` and scratch output paths. Run from the Consumer repository root.

```bash
packet="$PWD/handover/agent-5"
git -C "$TISS_ADMIN_ROOT" apply --whitespace=error "$packet"/patches/0082-*.patch
export WANTISS_GENERAL_REVIEW_FIXTURE="$RESULTS/review-fixture.json"
WANTISS_GENERAL_REVIEW_REHEARSAL=1 node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$REVIEW_EXPORT" general-product-review
node "$packet/dec25/general-product-review-mounted.cjs" "$REVIEW_EXPORT" "$WANTISS_GENERAL_REVIEW_FIXTURE" "$RESULTS"
```

Export the untouched Admin revision and append `--baseline` for the original false-success case. Agent 2 retains source integration and Agent 4 retains revision-paired verification. The scope reservation is released. No real supplier job, public listing or payment was started.
