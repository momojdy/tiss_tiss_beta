# General merchant order presentation

[Consumer patch 0077](../patches/0077-consumer-general-merchant-order-copy.patch) and [Admin patch 0078](../patches/0078-admin-general-merchant-order-copy.patch) add nine Vendor Account Studio fields at `dictionary.account.vendor.generalmerchantorders`. The existing General orders screen uses them for loading, unavailable and empty states, paging, refresh, uncertain and confirmed updates, and guidance after dispatch. The English labels retain the existing wording. The screen includes built-in account locale fallbacks for Haitian Creole, French, Spanish and Simplified Chinese.

The existing Buyer, merchant and staff order contracts still supply identifiers, prices, addresses, tracking references, role checks, statuses and action eligibility. Financial action labels and confirmations remain tied to their operational controls. CMS copy has no authority over account language, refund grants, price, payment rail or payout preferences.

| Pillar | Scope and verification |
| --- | --- |
| Business Space | Existing route `general/orders`, screen `WTX-BUSINESS-GENERAL-V-f07d22d6147d`. The existing `ManagedAccountCopyProvider` and account language preference resolve the nine fields. Refresh retains `WTX-BUSINESS-SPACE-V-ec066d9aaf12`. The mounted merchant cases read the same synthetic order and SKU as the paired decision packet, with the same USD 55.25 total. |
| Tiss Admin | Vendor Account Studio exposes the nine presentation fields. A staff editor can edit drafts. The existing publisher role controls publication. The mounted editor reads the isolated French and Simplified Chinese publications. |
| Buyer and Supabase | Existing Buyer order actions and all RPCs retain their authority. No schema change. The CMS lifecycle replay used the tracked routines and verified draft privacy, application-relevant storage locales and exact public readback. |

## Results

- The disposable CMS run published all nine fields in English, Haitian Creole, French, Spanish and Simplified Chinese. An ordinary member could not draft, and an editor could not publish. The editor saved the old French wording as a new draft and the publisher restored the exact prior public payload at version 3. [Lifecycle runs and skips](../evidence/dec25-order-copy/cms.tap) · [Public readback](../evidence/dec25-order-copy/published.json)
- Merchant Chromium exercised all nine fields in published French, published Simplified Chinese and built-in Spanish without a localized publication. The Simplified Chinese app reads storage locale `zh-CN` and the legacy `zh-Hans` reference. The three cases kept the same recorded order, SKU and amounts. Extra operational fields injected into the fixture CMS response were ignored. [French receipt](../evidence/dec25-order-copy/fr/mounted.json) · [Simplified Chinese receipt](../evidence/dec25-order-copy/zh-CN/mounted.json) · [Spanish fallback](../evidence/dec25-order-copy/es/mounted.json)
- Tiss Admin Chromium displayed the exact French and Simplified Chinese values for all nine fields and withheld the publish control from the editor. [Admin receipt](../evidence/dec25-order-copy/admin/mounted-admin.json) · [Editor capture](../evidence/dec25-order-copy/admin/general-account-studio-zh-CN.png)
- Both application typechecks passed. Consumer lint passed without warnings. Thirteen Consumer and 26 Admin focused assertions passed. Two older Admin CMS cases skipped on source eligibility. The CMS suite passed 14 tests with five other feature cases disabled. The browser Consumer export used Expo 58.1.4 against the repository’s 58.1.5 pin. Tiss Admin used its pinned 58.0.26. [Consumer checks](../evidence/dec25-order-copy/consumer-focused.tap) · [Admin checks](../evidence/dec25-order-copy/admin-focused.tap)

## Reproduce and integrate

Consumer main was `8ede477ebff2a5c2b458d1dfa691fe37229a42d5`. Prepare the unblocked December 24 series with 0066 deferred, then apply 0068, 0071, 0074, 0075 and 0077 in sequence. Tiss Admin was `125c54b151617f8c47b25a40956e88ff898afde0`. Apply 0078 independently. The Admin candidate also accepts 0072, 0073 and 0076. Agent 2 retains application integration. Agent 4 retains exact-revision integrated runs. Production CMS publication has a separate authorization gate.

Run from the Consumer repository root. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_PGLITE_MODULE`, `NODE_PATH`, `CHROMIUM` and scratch export paths. Configure `WANTISS_GENERAL_ORDER_COPY_READBACK` to a writable synthetic output file. The editor export reuses the existing Vendor Account Studio fixture.

```bash
packet="$PWD/handover/agent-5"
WANTISS_CMS_GENERAL_ORDER_COPY=1 node --test --test-isolation=none "$packet/dec17/cms-publication.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$BUSINESS_EXPORT" general-order-copy
node "$packet/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$ADMIN_EXPORT" stayz-bookings-editor
for locale in fr zh-CN es; do
  node "$packet/dec25/general-order-copy-mounted.cjs" "$BUSINESS_EXPORT" \
    "$packet/evidence/dec25-admin-order/general-order-fixture.json" \
    "$WANTISS_GENERAL_ORDER_COPY_READBACK" "$RESULTS/$locale" "$locale"
done
node "$packet/dec25/stayz-bookings-editor-mounted.cjs" "$ADMIN_EXPORT" \
  "$WANTISS_GENERAL_ORDER_COPY_READBACK" "$RESULTS/admin" general
```

The CMS source reservation is released. [Preparation log](../evidence/dec25-order-copy/preparation.log)
