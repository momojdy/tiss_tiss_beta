# Wallet Activity and History copy

Consumer `2e3ebcd171da6301bcb610d39f3ab0c4c65d254c`. Tiss Admin `bf06c79be4dd4ca71e12a12bf14d002a723cdb67`. Candidate 0016 edits only the Wallet Activity presentation in `WalletActivityScreen.tsx` and its Consumer dictionary entry. Candidate 0017 adds the same fields to the Admin Account Studio registry. Agent 2 controls paired integration. Agent 1 retains the owner-scoped Wallet loaders and SQL. Agent 3 owns visual review of the resulting copy.

| Existing census interaction | Presentation and authority |
| --- | --- |
| `WTX-WALLET-C-1c147a299a76-2` Activity filter | Seven managed labels. Filter codes and selected accessibility state continue to come from the active route. |
| `WTX-WALLET-C-0874a229ecf7` activity list | Recent Activity and History use separate whole-sentence empty messages. Existing published fragment fields serve as fallback. Errors and retry still use their existing fields. |
| `WTX-WALLET-C-14809535d84e` row and `WTX-WALLET-C-89d8b9c300e6` detail | Available copy covers the completed and status-unavailable cases. The owner-scoped contract supplies status, amount, currency, reference, ID and category. The display keeps the existing mapping for other status values. |

Use **Wallet → Activity and transaction details** in Account Studio. Search by field text or use **Show more fields** for fields beyond the first page. Draft and publication authorization use the existing versioned CMS lifecycle. Simplified Chinese publication uses `zh-CN`; the app language remains `zh-Hans` with the existing fallbacks. No content publication or migration is needed to integrate source. [Agent 2 interaction inventory](../../../docs/production-readiness/INTERACTION_INVENTORY.json)

## Replay

Use isolated checkouts and install locked dependencies in both. Set `CONSUMER`, `ADMIN` and `Handover` to the paired paths and this Agent 5 directory from current Consumer main.

```bash
git -C "$CONSUMER" apply --check --whitespace=error "$Handover/patches/0016-consumer-wallet-activity-copy.patch"
git -C "$ADMIN" apply --check --whitespace=error "$Handover/patches/0017-admin-wallet-activity-copy.patch"
git -C "$CONSUMER" apply "$Handover/patches/0016-consumer-wallet-activity-copy.patch"
git -C "$ADMIN" apply "$Handover/patches/0017-admin-wallet-activity-copy.patch"
HOME_CONSUMER_ROOT="$CONSUMER" TISS_ADMIN_ROOT="$ADMIN" \
  WANTISS_PGLITE_MODULE="$ADMIN/node_modules/@electric-sql/pglite" node --test --test-isolation=none \
  "$Handover/dec17/wallet-activity-copy.test.cjs" "$Handover/dec17/cms-publication.test.cjs" \
  "$Handover/dec17/cms-locale-and-creator-editor.test.cjs" "$Handover/scripts/wallet-utility-copy.test.cjs" \
  "$CONSUMER/tests/qa/wallet-activity-page.test.cjs"
(cd "$CONSUMER" && ./node_modules/.bin/tsc --noEmit && npm run lint)
npm --prefix "$ADMIN" run typecheck
```

`A5-WALLET-ACTIVITY-COPY-01` verified registry equality, labels in rendered component fixtures, filter codes, legacy fallback, status and transaction identity. Disposable SQL verified no readback from private drafts and exact public readbacks for `en`, `ht`, `fr`, `es` and `zh-CN`. These payloads are synthetic. Agent 3 can check the authored translations in light and dark after integration. [Sanitized execution log](../evidence/wallet-activity-copy.log)
