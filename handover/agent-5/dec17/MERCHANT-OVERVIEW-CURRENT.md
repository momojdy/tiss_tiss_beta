# Business Tools count recovery on the restored merchant grid

WP-04 and WP-15. Consumer `4b387474bceba7b500e03d6b2c0249d89d551c04`, Tiss Admin `3eba38bdde7b0f242f4349b5e80b880eb2e9e055`. [Patch 0041](../patches/0041-consumer-business-tools-current-count-scope.patch) supersedes 0033 for the current code.

The current Overview restores all merchant tiles and adds a separate branch for workspaces with unavailable combined financial reporting. The candidate keeps the restored grid, the General shortcut and its verified owner or admin gate. It keeps confirmed Goodies counts available in a mixed workspace with a missing generic source, and skips generic count requests where the workspace metadata already reports that source unavailable. A valid empty result, a pending read and failed counts still have different presentation. Retry refreshes the relevant source. The existing General feature now has its own catalogue and order management path. Overview does not derive General operational totals from the legacy relations.

| Consumer capability | Vendor and Admin authority | CMS and data |
| --- | --- | --- |
| Buy or book through an eligible feature | Business Tools on Overview `WTX-BUSINESS-TABS-V-fec1f90a06ac`. Feature navigation and workspace membership remain in the existing app. Admin and merchant commercial roles use the feature's own approved operation. | Pending and failure copy still come from the Business Space Home dictionary. Goodies counts are business-scoped product, enabled-builder and open-order reads. The generic path requires the existing configured legacy reports. General publication and order authority remain scoped to General. |

Six new `A5-MERCHANT-OVERVIEW-CURRENT` scenarios execute the current grid and count code using one synthetic mixed workspace. They include a verified owner reaching the same existing General orders shortcut while combined reporting is unavailable. These checks do not establish hosted generic ordering or mounted cross-role acceptance.

Agent 2 owns controlled source integration of the single candidate file `BusinessSpaceHomeScreen.tsx`. Agent 4 can pair it with the stored Goodies fixtures and verify the same merchant and order UUID after integration. The existing `goodies-secondary-orders.test.cjs` fixture fails four cases on clean Consumer main and on this candidate. Its extracted OrdersPanel now uses `useTheme`, which the fixture does not provide. This was recorded separately from the Overview tests. Agent 4 and Agent 2 own the existing fixture.

## Replay

Apply 0041 to a detached Consumer checkout at the revision above after `git apply --check --whitespace=error`. Point `HANDOVER_DIR` at the absolute Consumer handover directory and run from the detached checkout.

```bash
node --test --test-isolation=none --test-reporter=tap \
  "$HANDOVER_DIR/dec17/merchant-overview-current.test.cjs" \
  tests/{goodies-workspace,goodies-settlement,stayz-vendor-discovery-status,stayz-buyer-discovery}.test.cjs
./node_modules/.bin/tsc --noEmit
npm run lint
```

From Admin use the existing [parity runner](../scripts/admin-home-parity.sh) with `HOME_CONSUMER_ROOT` set to this Consumer root and [0040](HOME-SHOPPING-SCROLL-PARITY.md) applied. [Sanitized results](../evidence/merchant-overview-current.log)
