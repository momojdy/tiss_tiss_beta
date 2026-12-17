# Admin Finance transaction snapshot

Consumer reference `0bc74032df1c46cd836b6e280ca57bd1f7796084`. Tiss Admin patch base `02b3a81d2c052211c1d9cd7f117d904e25028691`. Patch 0012 applies independently of the application review candidate 0011.

| Surface | Authority | Candidate result |
| --- | --- | --- |
| Finance Transactions, Wallet, Refunds | `wantiss_admin_dashboard_snapshot('finance')` with the server's existing `wantiss_has_permission('finance','view')` check | A delayed read shows loading. A server rejection, transport error or malformed snapshot shows retry. A confirmed empty snapshot can show an empty list. Populated tabs preserve the same transaction IDs. |
| Transaction summaries and range chart | The tracked snapshot query returns recent rows and has no 6- or 12-month aggregate. | Summaries appear after a confirmed read and describe the snapshot. The synthetic range chart is available in prototype preview. Live staff see Wallet volume history as unavailable. |
| Financial action requests | Scoped request list and review RPCs with their existing `finance.view:view` and `finance.approve:manage` grants | The queue handles its own loading, failure and results independently of the transaction snapshot. |
| Generic settlement, payout and reconciliation | Await an approved cross-feature authority | Existing unavailable states. Dedicated Goodies settlement and Wallet policy have separate renderers. |

The latest tracked snapshot definition combines recent Wallet transactions and pending legacy adjustments and caps the result at 1,000 rows. Any future period chart needs an authorized time-series source with defined dates, currency treatment and snapshot boundaries. Agent 1 owns contract confirmation. This candidate needs no migration. [Tracked snapshot definition](../../../supabase/migrations/20261101073830_business_application_business_link_and_verification_state.sql#L277)

Agent 2 reserved Finance. Candidate source scope is `FinanceScreen.tsx` and the Finance-only additions to `adminBackend.ts`, `hydrateAdminState.ts`, `state/db.ts` and `AdminSnapshotBoundary.tsx`. Agent 2 controls application integration. Agent 4 can follow with the existing disposable Wallet lifecycle fixture to match the owner, Wallet and transaction IDs, then confirm the direct Admin read at the integrated revision. The local tests exercised the actual snapshot client, hydration, retry boundary and component rendering with synthetic transport responses.

## Reproduction

Use an isolated Admin copy at the recorded revision with its locked dependencies installed. Set `Handover` to the absolute path of this Agent 5 directory in Consumer main and run from Admin.

```bash
git apply --check --whitespace=error "$Handover/patches/0012-admin-finance-snapshot-states.patch"
git apply "$Handover/patches/0012-admin-finance-snapshot-states.patch"
git diff --check
TISS_ADMIN_ROOT="$PWD" node --test --test-isolation=none \
  "$Handover/dec17/finance-queue.test.cjs" \
  "$Handover/scripts/admin-generic-finance.test.cjs"
npm run typecheck
npm run test:goodies
npm run test:auth
```

The 13 TAP assertions include the existing scoped action request, placeholder and Goodies regressions. Five added cases cover preview/live distinction, loading, recovery from denied, failed and malformed reads, shared transaction IDs across three Admin tabs and an in-flight staff-account switch. [Full sanitized execution log](../evidence/finance-snapshot-states.log)
