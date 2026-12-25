# General translation review receipt

[Admin patch 0073](../patches/0073-admin-general-translation-receipt.patch) applies to `c433275e6a01110422e875b00dd6d649ded5e53c`. It only changes the existing General product translations screen. The controlled integration belongs to Agent 2. Consumer reference `f0afcad8ac60f8d1f463156e315cc8bcd0f37bbb` includes the SDK 58 dependency alignment. No Consumer application patch or migration is required for 0073.

The production source previously announced “Translation saved” after a null receipt. The candidate binds queries and open forms to the current staff identity, grant, input and page. It confirms product ID, target language, source text, saved fields, terms and returned version before reporting success. An uncertain result refreshes the list. The old form cannot reopen the write by retrying or regaining a grant. The canonical garment review remains based on the original description. The form’s new recovery messages follow the five staff interface languages.

| Pillar | Authority and change |
| --- | --- |
| Buyer | The existing General localized product projection uses the current account locale. The product and SKU IDs, prices, inventory, merchant name and raw supplier description remain authoritative. |
| Business Space | The merchant product editor retains catalogue and supplier facts. Translation review grants no merchant inventory, media, moderation or publication rights. |
| Admin | The translation queue reads with `importer.moderation.review:view`. The existing save procedure enforces `manage` and the exact source title, source description and expected translation timestamp. The candidate only confirms this procedure’s returned record. |
| CMS | Recovery text is interface localization. General product translations remain catalogue content governed by the translation RPC and its audit rows. They are separate from Account Studio. |

The [disposable PostgreSQL replay](../evidence/dec25-translation/native.tap) exercised the tracked staff grant predicate, Admin save and work queue, and the localized Buyer projection using one synthetic product and SKU. The same product retained 2,900 USD minor units and stock 8. A stale source or translation version was denied. Staff revocation denied subsequent reads and writes. The isolate used the paired test fixture and the scoped tracked localization functions, with no live product data. The [mounted Admin replay](../evidence/dec25-translation/mounted.json) reused the same database receipt. It rejected malformed results, a missing receipt, a mismatched language, and a late response after a staff change. The existing garment measurement panel remained reachable. [Baseline defect](../evidence/dec25-translation/browser-baseline.log) · [Receipt screen](../evidence/dec25-translation/general-translation-receipt.png) · [Admin checks](../evidence/dec25-translation/admin-focused.tap)

## Reproduce

Use the existing isolated PostgreSQL and Playwright dependency paths. Set `WANTISS_GENERAL_TRANSLATION_FIXTURE` to a fresh local path for the synthetic database readback. Set `TISS_ADMIN_ROOT` to an isolated Admin checkout with 0073 applied.

```bash
WANTISS_GENERAL_TRANSLATION_REVIEW=1 node --test --test-isolation=none --test-name-pattern='General translation review' handover/agent-5/dec24/general-commerce-paired.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$TISS_ADMIN_ROOT" "$TRANSLATION_EXPORT" general-translation-review
node handover/agent-5/dec25/general-translation-review-mounted.cjs "$TRANSLATION_EXPORT" "$WANTISS_GENERAL_TRANSLATION_FIXTURE" "$RESULTS"
```

Export the untouched Admin revision and add `--baseline` to reproduce the false success. All application and browser writes used disposable fixtures. The source reservation is released with this delivery.
