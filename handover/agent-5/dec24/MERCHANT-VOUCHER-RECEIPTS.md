# General merchant voucher receipts

Consumer `ef59b54da8147ef76002487a1feb5a25ae472187` and Admin authority source `a46015c19e766df0032fc39fedf4541f18a809d9`. [Consumer patch 0058](../patches/0058-consumer-general-voucher-confirmation.patch) applies to the existing Business Space General voucher panel. Scope is `src/screens/businessSpace/GeneralVoucherDrafts.tsx`. Agent 2 owns application integration. No migration reservation is requested.

Previously the list could retain the prior page's campaign controls after a rejected read. The patched panel shows actions only for a validated list from the current workspace and page. Form submission keeps its inputs until the existing create RPC returns a voucher UUID. Activation and archive require the existing Boolean confirmation. An uncertain reply refreshes the list and does not automatically retry the write. The patch preserves the server's market, currency, merchant funding, redemption and checkout rules.

| Pillar | Existing authority and tested scope |
| --- | --- |
| Business Space | General voucher dispatch `WTX-BUSINESS-GENERAL-V-dc04183b44d6`, save `WTX-BUSINESS-SPACE-V-7862093494bc` and row actions `WTX-BUSINESS-SPACE-V-c927aeb8b953`. The existing `wantiss_general_voucher_drafts`, create, activate and archive RPCs own the exact merchant campaign row. The UI filters unusable receipts and requires a confirmed market for creation. |
| Consumer | `wantiss_general_available_vouchers` exposes only eligible active campaigns for the selected market and currency while the existing catalogue, checkout and voucher gates allow it. The same fixture voucher UUID appeared to Buyer only after activation and opening the isolated gates, then disappeared on archive. No checkout or payment was executed. |
| Admin | The existing General Voucher drafts panel uses the platform funding scope and `general.promotions.manage` for read or write with a reasoned mutation. The isolated staff fixture read the independently funded platform draft. It could not read or archive the merchant row through those RPCs. |
| CMS | New loading, empty, failure and receipt messages are presentation. Codes, values, fees, amounts, availability and staff or merchant permissions remain operational. The receipt messages use local application copy. The [managed state follow-up](#managed-voucher-state-copy) covers loading, unavailable and confirmed empty results. |

## Replay

Use the pinned Consumer application baseline and the candidate with 0058. The recorded unpatched fixture uses Consumer `8ca315f2bc13a28b8d20ebeed25a367f155a499a`, with the same source and dependency files. From the Consumer delivery checkout, use the installed locked dependencies. Make Playwright resolvable and set `CHROMIUM`. Use Agent 1's documented `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` for the PostgreSQL fixture.

```bash
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_BASELINE" "$VOUCHER_BASELINE_EXPORT" merchant-vouchers
node handover/agent-5/dec24/export-component-fixture.cjs "$HOME_CONSUMER_ROOT" "$VOUCHER_CANDIDATE_EXPORT" merchant-vouchers
node handover/agent-5/dec24/merchant-vouchers-mounted.cjs "$VOUCHER_BASELINE_EXPORT" "$VOUCHER_CANDIDATE_EXPORT" "$VOUCHER_EVIDENCE"
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/merchant-vouchers-postgres.test.cjs
```

Chromium mounts the actual merchant component and routes it to a deterministic fixture transport. It reproduces the prior stale-action failure and verifies pagination recovery, invalid reads, an unrelated workspace result, unconfirmed creation or activation, and exact receipt actions. The separate native PostgreSQL run uses tracked voucher lifecycle, access and receipt SQL with compact synthetic catalogue eligibility. Production, provider calls and activation gates stayed untouched.

[Chromium results](../evidence/merchant-vouchers/mounted.json) · [Archived synthetic campaign](../evidence/merchant-vouchers/archived-voucher.png) · [Cross-role SQL results](../evidence/merchant-vouchers/postgres.tap) · [Checks](../evidence/merchant-vouchers/checks.log)

## Managed voucher state copy

[Consumer 0059](../patches/0059-consumer-general-voucher-copy.patch) follows 0058. [Admin 0060](../patches/0060-admin-general-voucher-copy.patch) adds `dictionary.account.vendor.generalvoucherdrafts` to Account Studio → Vendor → General vouchers. Current source is Consumer `7a307853bca279d423bd3e43ad863ad57d0f6a93` and Admin `a46015c19e766df0032fc39fedf4541f18a809d9`. The five fields cover market loading and unavailability, campaign loading and unavailability, and confirmed empty pages. Server receipts, checkout conditions, campaign status, amounts and redemptions retain their existing authority.

Chromium read all five synthetic published fields while exercising retry, uncertain saves and the exact archive receipt. The tracked CMS routines saved drafts privately and published and read back the same five registry fields in each supported locale. The second synthetic French publication rolled back to the earlier payload. Both type checks and targeted lint passed. [Mounted results](../evidence/merchant-voucher-copy/mounted.json) · [Managed empty state](../evidence/merchant-voucher-copy/managed-empty-vouchers.png) · [Executed CMS tests](../evidence/merchant-voucher-copy/cms.tap)

Use the offline export steps above and set `WANTISS_MERCHANT_VOUCHER_MANAGED_COPY=1` for the mounted script. For the SQL replay set `WANTISS_CMS_VOUCHERS=1`, `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT` and `WANTISS_PGLITE_MODULE` and run `node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec17/{cms-publication,account-studio-scope}.test.cjs`. Agent 2 retains integration. No hosted copy was published.
