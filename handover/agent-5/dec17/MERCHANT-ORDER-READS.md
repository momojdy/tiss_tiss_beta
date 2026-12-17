# Business Space order read scope

WP-04 and WP-15 candidate 0032. Consumer base `aeb54c8ab87f051a1e66941a663c00b4bd64cfa3`. Admin verification base `5fbca5fdace541729ee7b9becfd1c3f2655f77c6`.

## Changed dependency rows

| Consumer action | Business Space screen and interaction IDs | Admin and CMS | Contract, permissions and publication | Verification |
| --- | --- | --- | --- | --- |
| Buy or book where the feature has an approved order producer | Feature detail, Orders and requests. `WTX-BUSINESS-DISPATCH-V-15dd30724001`, filter `WTX-BUSINESS-SPACE-V-9b869072f8f6`, refresh `WTX-BUSINESS-SPACE-V-44bb361ce741` | No generic Admin queue authority was established. The retry and availability text in this candidate is local UI presentation. Order rows contain operational data. | Existing client reads `feature_orders` by exact workspace and feature. Tracked compatibility SQL grants authenticated member read under RLS. Hosted relation and production order producer remain unconfirmed on current source. Listing approval and restriction gates remain feature-specific. | `A5-MERCHANT-ORDERS-01` through `04` |
| View the vendor-side order in the selected workspace | Orders panel, Other orders. `WTX-BUSINESS-PANELS-V-177558b77c23`, filter `WTX-BUSINESS-SPACE-V-9b869072f8f6-3`, previous `WTX-BUSINESS-SPACE-V-bc50103c67d9`, next `WTX-BUSINESS-SPACE-V-1e406b41d2ad` | Same Admin and CMS authority. Dedicated Goodies fulfillment keeps the existing separate contract. | Client uses a paged workspace read with a stable creation time and ID sort. It displays rows and actions only for the confirmed account, workspace, page and refresh revision. Existing mutations still require an approved backend for their applicable feature. | `A5-MERCHANT-ORDERS-01` through `06` |

## Evidence and remaining authority

The compatibility definition is tracked in [migration 202610100001](../../../supabase/migrations/202610100001_business_space_compatibility.sql). The [previous source admission check](../../../docs/homepage/PHASE_6_SOURCE_ADMISSION.md) recorded the generic relation as absent from its inspected hosted schema. This increment did no hosted query or write. The candidate distinguishes a confirmed empty list from pending, denied, failed, malformed and wrong-scope reads. A full generic page permits paging even with no Goodies orders. The dedicated Goodies workspace skips the legacy query.

Agent 1 still needs to identify the approved feature-level order producer, merchant and staff permissions, and authority for the existing `advance_order` and `cancel_order` callers and refund path. Agent 4's established Goodies and Stayz fixtures retain their domain-specific scope. The six new cases use one synthetic legacy read record where relevant. They exercise actual screen functions with stubbed transport and do not establish an order across Buyer, merchant, Admin and Supabase. On an approved disposable contract, Agent 4 should confirm exact order ID linkage, signed-out and out-of-workspace denial, and feature-specific publication, restriction and transition rules. The Business Space overview count uses a separate read. [Patch 0033](MERCHANT-OVERVIEW-COUNTS.md) addresses that surface.

## Replay

Patch [0032](../patches/0032-consumer-workspace-order-read-scope.patch) changes only `BusinessSpaceMarketplaceScreens.tsx`. Agent 2 integrated at Consumer `dc7646d7c1a4ba5c7d5967521b597b017bf7b07c` and verified the exact order in mounted Business Space. [Integration receipt](../../agent-2/evidence/dec17-business-legacy-orders.json). No migration is included. With package dependencies installed, run from the isolated Consumer checkout. Set `HANDOVER_DIR` to the absolute path of the Consumer repository's `handover/agent-5` directory.

```bash
git apply --check --whitespace=error "$HANDOVER_DIR/patches/0032-consumer-workspace-order-read-scope.patch"
git apply "$HANDOVER_DIR/patches/0032-consumer-workspace-order-read-scope.patch"
node --test --test-isolation=none --test-reporter=tap \
  "$HANDOVER_DIR"/dec17/{merchant-order-reads,legacy-listings,feature-requirements,legacy-payout-read}.test.cjs \
  tests/{stayz-vendor-discovery-status,stayz-buyer-discovery,goodies-secondary-orders,goodies-workspace,goodies-settlement}.test.cjs
./node_modules/.bin/tsc --noEmit
npm run lint
```

The paired Admin checkout also runs the workflow parity tests named in [admin-home-parity.sh](../scripts/admin-home-parity.sh) with `HOME_CONSUMER_ROOT` set to the patched Consumer root. For per-assertion counts, add `--test-isolation=none --test-reporter=tap` after `node --test`. The [sanitized results](../evidence/merchant-order-reads.log) record the exact checks.
