# Business Space overview counts

WP-04 and WP-15 candidate 0033. Consumer base `b4894263edc093cd6b190102fdaf6bd297311553`. Admin verification base `5fbca5fdace541729ee7b9becfd1c3f2655f77c6`.

| Consumer action | Merchant operation and stable IDs | Admin and CMS | Supabase and permission boundary | Scoped cases |
| --- | --- | --- | --- | --- |
| Buy or book in a feature with an approved order source | Business Space Overview `WTX-BUSINESS-TABS-V-fec1f90a06ac`, pull to refresh `WTX-BUSINESS-SPACE-V-dcbb0f5f22de` and open a feature `WTX-BUSINESS-SPACE-V-46d8a4dd27e2` | Count values are operational data. The existing Account Studio dictionary `dictionary.account.vendor.businessspacehomescreen` supplies `copy_ba3bbbe10d8b` and `copy_e2544bccb4a3` for pending and unavailable presentation. | The Goodies tile reads its existing product, enabled builder and open order data with exact business filters. Legacy tiles keep the tracked `listings` and `feature_orders` reads under their existing business-membership boundary. | `A5-MERCHANT-OVERVIEW-01` through `05` |

The prior screen grouped all five reads into one response. In a mixed workspace, a missing or denied legacy relation prevented valid Goodies counts from rendering. A missing Goodies count could appear as zero. The candidate reads the two source families independently and shows a retry for a failed group. A loading or older response can no longer present a count for the current account, workspace or refresh revision. Existing General presentation makes no count requests. Publication and financial values use their existing source authorities.

No backend change is included. Tracked legacy compatibility and the earlier hosted inventory are linked in the [orders read handover](MERCHANT-ORDER-READS.md). A new hosted authority was not established. Existing feature eligibility, publication and restriction rules are separate from these tile reads. The legacy path retains the existing bounded relation response and needs an approved reporting contract before it can be accepted as an authoritative total for large workspaces.

The five cases execute the actual Overview component with deterministic synthetic responses. They verify each source's independent failure, exact Goodies count retrieval, status filtering, current workspace scope, and the dedicated Goodies and General paths. They do not create operational records. Agent 4 can pair this with the existing domain fixtures when verifying the integrated app, including one identical open order on the Buyer and merchant paths and the currently applicable Admin operation. Mounted and hosted acceptance remain open.

[Patch 0041 and the current replay](MERCHANT-OVERVIEW-CURRENT.md) supersede 0033 after the Business Tools grid and merchant reporting updates.

## Replay

[Patch 0033](../patches/0033-consumer-business-tools-count-scope.patch) changes only `BusinessSpaceHomeScreen.tsx`. Agent 2 owns source integration and can apply it independently of 0032. Both apply to the pinned Consumer base and can run together. From the isolated Consumer checkout set `HANDOVER_DIR` to the absolute path of `handover/agent-5`.

```bash
git apply --check --whitespace=error "$HANDOVER_DIR/patches/0033-consumer-business-tools-count-scope.patch"
git apply "$HANDOVER_DIR/patches/0033-consumer-business-tools-count-scope.patch"
node --test --test-isolation=none --test-reporter=tap \
  "$HANDOVER_DIR"/dec17/{merchant-overview-counts,legacy-listings,legacy-payout-read}.test.cjs \
  tests/{goodies-workspace,goodies-settlement,goodies-secondary-orders,stayz-vendor-discovery-status,stayz-buyer-discovery}.test.cjs
./node_modules/.bin/tsc --noEmit
npm run lint
```

For the combined run, also apply 0032 and add `merchant-order-reads.test.cjs` and `feature-requirements.test.cjs` from `$HANDOVER_DIR/dec17`. Run [Admin parity](../scripts/admin-home-parity.sh) from the pinned Admin checkout with `HOME_CONSUMER_ROOT` set to the candidate Consumer checkout. The [sanitized log](../evidence/merchant-overview-counts.log) records the results.
