# General merchant stock confirmation

[Consumer patch 0074](../patches/0074-consumer-general-stock-readback.patch) updates the existing published-product stock panel. The old panel sent the inventory write, reloaded discounts and kept the previous stock labels. The candidate reads the selected product and draft using the current owner or admin workspace, then confirms the exact SKU and quantity before updating the display. An unconfirmed response clears the old values and offers a fresh read. A changed draft revision refreshes the product editor. Stock and discount writes remain mutually exclusive in the open panel.

The source baseline was Consumer `d854c6cc5a268bb5d45559c03411c70ec101e2c0`. The integration patch was generated after the unblocked 15-patch series plus 0068 and 0071 on `c5469aa85f77a1ee969bc892826281124c343257`'s source. The patch assumes 0065’s seller-question mount and preserves it. Apply 0074 after 0065. If 0066 remains blocked, skip it through the existing preparation script. No new backend routine, marketplace activation or release is included.

| Pillar | Current authority |
| --- | --- |
| Business Space | Existing published-product stock control at `general/products/published/stock-and-discounts`. `wantiss_general_update_inventory` writes to the exact product and active SKU. `wantiss_general_get_draft` uses the current workspace and draft and exposes the authoritative published SKU list and draft revision. |
| Buyer | The existing product cards read the same SKU and shared inventory pool. Available quantity accounts for reservations. Its price, variant identity and existing publication restrictions are preserved. |
| Admin | Existing catalogue moderation and publication controls remain with their dedicated scopes. No new staff inventory authority is introduced. Admin integrated revisions for 0069 and 0070 are verified separately below. |
| CMS | Loading, retry, empty and stock-confirmation wording is presentation in the local merchant component. Quantities, reserves, SKU identity, workspace eligibility and publication state remain operational and outside ordinary CMS. |

The isolated PostgreSQL run updated both synthetic variants from eight to six shared stock units through one SKU write. Buyer availability was four after two reserved units. Both SKU IDs and prices were unchanged. A repeat at the same quantity kept the revision. An unrelated workspace, an inactive pool identifier and a quantity below reserved inventory were denied. Checkout stayed disabled. The browser reused the same isolated product and SKU data and exercised malformed response recovery, both current stock labels, the editor refresh, tenant switching, and an ignored late receipt. [Isolated results](../evidence/dec25-general-stock/native.tap) · [Mounted result](../evidence/dec25-general-stock/mounted.json) · [Browser capture](../evidence/dec25-general-stock/general-stock-confirmed.png)

The browser uses the isolated Expo 58.1.4 fixture dependencies. Consumer main now pins Expo 58.1.5. Configured lint, TypeScript, combined-candidate TypeScript and 24 General regressions passed. Agent 2 retains application integration and the matching dependency and runtime rerun. No production records were written.

## Exact integrated Admin verification

Admin `125c54b151617f8c47b25a40956e88ff898afde0` includes 0069 at `da34b68` and 0070 at `125c54b`. The Browser Konsoliss verification passed on the exact Admin source using the earlier isolated quote. The five-locale Group Buy publication and rollback passed with the integrated Admin registry and the staged Consumer 0068, which remains pending on application main. [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/51697631784) · [Konsoliss browser](../evidence/dec25-general-stock/integrated-admin-konsoliss.json) · [Group Buy CMS](../evidence/dec25-general-stock/integrated-admin-cms.tap)

## Reproduce

Use the prior socket-only PostgreSQL and Playwright setup and the exact revisions above. Set `WANTISS_GENERAL_STOCK_FIXTURE` to a fresh output path. Put 0074 after 0065 in the isolated Consumer checkout.

```bash
WANTISS_GENERAL_STOCK_READBACK=1 node --test --test-isolation=none --test-name-pattern='General merchant stock' handover/agent-5/dec24/general-commerce-paired.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$HOME_CONSUMER_ROOT" "$STOCK_EXPORT" general-stock-readback
node handover/agent-5/dec25/general-stock-mounted.cjs "$STOCK_EXPORT" "$WANTISS_GENERAL_STOCK_FIXTURE" "$RESULTS"
```

Export the untouched Consumer revision and add `--baseline` to the browser command to reproduce the stale stock label. The browser and SQL test use disposable data. The source reservation is released.
