# General merchant selling market readback

[Consumer patch 0083](../patches/0083-consumer-general-selling-market-readback.patch) verifies the existing published-product market action in Business Space. The baseline displayed “Selling markets saved” with no receipt and an unchanged draft. The candidate requires the returned revision and checks the same draft, published product, primary market and complete saved additional markets. An uncertain response blocks another save until a fresh read. Moving to another staff role, account, workspace or draft discards the old editor. The existing additional-market checkboxes expose their saved selection on web.

| Pillar | Authority |
| --- | --- |
| Business Space | `general/products/draft` at `WTX-BUSINESS-GENERAL-V-6b6e081b6da9`. The existing “Save selling markets” control `WTX-BUSINESS-SPACE-V-2b817f0a2aae` uses `wantiss_general_set_listing_markets` and rereads `wantiss_general_get_draft`. The server checks current owner or admin workspace access, the exact draft revision and listed markets. |
| Buyer | Existing discovery reads the same product, SKU, price, stock pool and cover media in each eligible market. Market selection grants no checkout or delivery availability. |
| Admin | Existing moderation and publication rules retain their authority. The correction introduces no new Admin operation or market eligibility rule. |
| CMS | Market help and recovery messages remain presentation. Market selection, primary market, visibility, pricing, stock and product identifiers remain operational data. |

Consumer base `bcbb0b290a8949310366126fe5ef825987f3cb50`. Admin reference `125c54b151617f8c47b25a40956e88ff898afde0`. 0083 applies on clean Consumer and with the prepared unblocked December 24 series plus 0068, 0071, 0074, 0075 and 0077. Agent 2 retains application integration.

## Verification

- Disposable PostgreSQL added Canada to the same isolated published listing at revision 7 and removed it at revision 8. Haiti remained the primary market. A repeat returned the same revision. The routine denied an unauthorized workspace, a stale revision and an additional market duplicating the primary. Buyer discovery compared the same listing, SKU prices, stock and media in the eligible countries. [PostgreSQL result](../evidence/dec25-general-market-save/native.tap) · [Synthetic draft reads](../evidence/dec25-general-market-save/market-fixture.json)
- Chromium mounted the actual merchant product editor and reproduced false success on the baseline. The candidate rejected a foreign draft, an empty receipt and a stale market set. It confirmed both the addition and removal and ignored a late result after the merchant role was revoked. [Baseline](../evidence/dec25-general-market-save/mounted-baseline.log) · [Mounted result](../evidence/dec25-general-market-save/mounted.json) · [Screen capture](../evidence/dec25-general-market-save/general-market-save-confirmed.png)
- TypeScript and all 15 focused assertions passed. Scoped lint reported one identical pre-existing JSX apostrophe warning on both trees. Chromium used the installed Expo 58.1.4 fixture against Consumer’s 58.1.5 pin. [Static checks](../evidence/dec25-general-market-save/static-final.log) · [Focused tests](../evidence/dec25-general-market-save/focused.tap)

## Reproduce

Stage 0083 in the detached Consumer checkout. Run from the Consumer repository root. Set `HOME_CONSUMER_ROOT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, `NODE_PATH`, `CHROMIUM` and scratch output paths. The existing isolated General checkout fixture uses no payment provider.

```bash
packet="$PWD/handover/agent-5"
git -C "$HOME_CONSUMER_ROOT" apply --whitespace=error "$packet"/patches/0083-*.patch
export WANTISS_GENERAL_MARKET_SAVE_FIXTURE="$RESULTS/market-fixture.json"
node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$MARKET_EXPORT" general-selling-markets
node "$packet/dec25/general-selling-markets-mounted.cjs" "$MARKET_EXPORT" "$WANTISS_GENERAL_MARKET_SAVE_FIXTURE" "$RESULTS"
```

To reproduce false success, export the original revision and append `--baseline`. Agent 4 retains exact integrated and native reruns. The scoped source reservation is released.
