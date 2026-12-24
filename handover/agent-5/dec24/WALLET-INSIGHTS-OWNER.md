# Wallet Insights account boundary

Consumer `8ca315f2bc13a28b8d20ebeed25a367f155a499a`, Tiss Admin `185fc8c905e037b097d655f5b2be6bb4165a1914`. [Consumer 0055](../patches/0055-consumer-wallet-insights-owner-scope.patch) scopes the report, chart selection and refresh to the current account. [Admin 0056](../patches/0056-admin-wallet-insights-loading-copy.patch) registers one new accessibility field in the existing Account Studio screen. Agent 2 owns application integration. The scope is Wallet Insights, one built-in fallback label across the supported locales, and the matching registry rows. No migration reservation is requested.

The mounted baseline retained the first account’s totals when the same screen instance received a second real local Supabase session. The normal app shell also handles account changes. This test holds the Insights component mounted to verify its own boundary. The fix starts fresh on a different account, aborts pending report reads, and checks the session on both sides of the RPC. Sign-out clears the report and cannot trigger a signed-out read. An unavailable response for the new account leaves the old report hidden. A failed refresh can still show the last report for the same owner.

## Four-pillar state delta

| Surface | Existing authority | Verified result |
| --- | --- | --- |
| Buyer Wallet Insights `WTX-WALLET-C-e3a2c8e3361e`, period selection `WTX-WALLET-C-acb74f4a3fc5`, retry `WTX-WALLET-C-e362db418971` | `get_my_wallet_cash_flow` reports completed USD ledger activity for `auth.uid()`, under invoker permissions, with fixed 7-, 30- and 90-day groupings. | Mounted two authenticated fixture accounts and held a completed first-account response until the second account loaded. The first account’s totals remained hidden after retry and sign-out. Disposable PostgREST also denied an anonymous read and excluded pending and non-USD rows. |
| Business Space | This screen reads a personal Wallet. Merchant Finance remains in its existing scoped workspaces. | No tenant finance operation is part of this screen. |
| Tiss Admin and CMS | Account Studio `dictionary.account.wallet.walletinsightsscreen` exposes `copy_wallet_insights_loading` for the accessibility label. Existing draft and publish grants apply. | Authorized isolated save, publish, readback and rollback passed with the five storage locales. Mounted English read the synthetic published label. The locally translated fallback remains available when no locale content is published. |
| Protected records | Owner, periods, amounts, category, permissions and currency come from Auth and ledger contracts. | The fixture uses real local GoTrue and PostgREST with synthetic Wallet rows and a compact fixture-only owner SELECT policy. The tracked cash-flow routine is unchanged. |

[Browser and services](../evidence/wallet-insights-owner/mounted.json) · [Rendered synthetic Wallet](../evidence/wallet-insights-owner/wallet-insights-second-account.png) · [CMS lifecycle](../evidence/wallet-insights-owner/cms.tap) · [Locale checks](../evidence/wallet-insights-owner/locales.tap)

## Reproduce

Use locked dependencies and the pinned detached Consumer and Admin revisions. Apply 0055 to the Consumer candidate and 0056 to Admin. Keep one baseline Consumer checkout. Node 24, Chromium, a resolvable Playwright package and PostgreSQL 17.6 match the existing isolated service runner. Set `WANTISS_NATIVE_PG_BIN` and the local runtime package paths as in the [Sticker service fixture](../dec21/STICKER-STUDIO-BROWSER.md).

```bash
node handover/agent-5/dec24/export-wallet-insights-fixture.cjs "$CONSUMER_BASELINE" "$WANTISS_WALLET_INSIGHTS_BASELINE"
node handover/agent-5/dec24/export-wallet-insights-fixture.cjs "$HOME_CONSUMER_ROOT" "$WANTISS_WALLET_INSIGHTS_CANDIDATE"
node handover/agent-5/dec24/wallet-insights-mounted.cjs --native-bin "$WANTISS_NATIVE_PG_BIN" \
  --report "$WANTISS_WALLET_INSIGHTS_OUTPUT/mounted.json"
WANTISS_CMS_WALLET_INSIGHTS=1 node --test --test-isolation=none --test-reporter=tap \
  handover/agent-5/dec17/{cms-publication,account-studio-scope}.test.cjs
```

Set `WANTISS_PGLITE_MODULE` to Admin’s local `@electric-sql/pglite` for the last command. The browser serves synthetic published copy through the existing reader. The independent PGlite test exercises the actual tracked draft, publication and public read routines. Native assistive technology behavior and Agent 2’s integration receipt remain open. Production stayed read-only.
