# General delivery, pickup and shop availability

[Consumer patch 0061](../patches/0061-consumer-general-fulfillment-receipts.patch) applies at Consumer `f48fde711408ec7e91c878282882530b9299d600`. The market authority was reviewed at Admin `a46015c19e766df0032fc39fedf4541f18a809d9`. The candidate is limited to `src/screens/businessSpace/GeneralFulfillmentSettings.tsx` and `src/screens/businessSpace/GeneralShopServiceSettings.tsx`. Agent 2 owns integration. There is no Admin source patch or migration in this batch.

Editing the fee on a disabled area preserves its availability. Delivery and pickup writes require the requested Boolean receipt and matching saved values. A successful disable returns `false`. Shop service writes require a successful receipt and matching saved hours, time zone, closure and fast-delivery target. Uncertain outcomes keep form input and require an explicit read before another write. An earlier workspace’s response cannot confirm a save for the newly selected workspace.

| Surface | Canonical operation and boundary | Verification |
| --- | --- | --- |
| Business Space General fulfillment `WTX-BUSINESS-GENERAL-V-12c4c992acfa`, save `WTX-BUSINESS-SPACE-V-a7645bba9e88`, edit `WTX-BUSINESS-SPACE-V-9e934a56af8d`, toggle `WTX-BUSINESS-SPACE-V-2900c316fdae` | The existing `wantiss_general_fulfillment_settings`, `wantiss_general_set_delivery_area` and `wantiss_general_set_store_pickup` use merchant workspace membership, market rules and canonical coverage. Pickup requires the verified business address in the market. | Mounted Chromium reproduced the baseline and checked disabled fee edits, failed readback, retry and confirmed pickup disablement. The database fixture exercised exact fee and state readback and foreign workspace denial. |
| Business Space shop opening hours and closures | `wantiss_general_shop_service_settings` and `wantiss_general_set_shop_service` use the signed-in actor's workspace permissions. The existing server derives current opening status and verified fast-delivery evidence. | Mounted recovery, exact closure and reopening, and an old workspace's held response. The database fixture checked overnight hours, rejection of an invalid zone and foreign workspace denial. |
| Consumer General fulfillment preview | `wantiss_general_fulfillment_preview` reads the eligible product, same merchant, market and the signed-in Buyer’s address. The shop's registered address appears only when pickup is eligible and enabled. | Synthetic merchant `id(10)`, market `id(12)`, product `id(21)` and Buyer address `id(31)` share the same database fixture. Verified delivery fee, disabled area, foreign address isolation, pickup enable and disable, and the performance threshold with three distinct synthetic buyers. |
| Admin General market policy | Existing shopping market policy determines available market and currency. Workspace fulfillment stays within the relevant merchant authority. | Existing market and catalogue eligibility were supplied as synthetic inputs. No Admin browser flow or hosted activation was part of this checkpoint. |
| CMS and localization | Loading labels, read failure explanations and confirmation recovery are local application presentation. These are candidates for the existing Account Studio authoring workflow. Exact service hours, fees, addresses, market eligibility and performance evidence remain operational. | Mounted English state and accessibility labels. Managed translations and editor publication for this panel remain open. |

## Replay

Use locked dependencies in the application checkouts and apply 0061 to the candidate checkout. The recorded baseline export used Consumer `8ca315f2bc13a28b8d20ebeed25a367f155a499a`, whose application and dependency files match the exact patch base. Run from Consumer with the delivery files, a resolvable Playwright installation, `CHROMIUM`, and Agent 1’s `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` set to a local PostgreSQL binary directory and client module.

```bash
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_BASELINE" "$FULFILLMENT_BASELINE_EXPORT" general-fulfillment
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_CANDIDATE" "$FULFILLMENT_CANDIDATE_EXPORT" general-fulfillment
node handover/agent-5/dec24/general-fulfillment-mounted.cjs "$FULFILLMENT_BASELINE_EXPORT" "$FULFILLMENT_CANDIDATE_EXPORT" "$FULFILLMENT_EVIDENCE"
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/general-fulfillment-postgres.test.cjs
```

Run the four focused suites in the candidate checkout.

```bash
node --test --test-isolation=none --test-reporter=tap tests/{general-favs-service-completion,general-import-phase4-8,general-shopping-nonpayment,general-shopper-continuity}.test.cjs
```

The mounted test intercepts browser requests with deterministic fixtures. A separate native PostgreSQL suite runs the tracked authorization, fulfillment preview, merchant settings and delivery evidence routines with synthetic records. [Mounted results](../evidence/general-fulfillment/mounted.json) · [Synthetic shop closure](../evidence/general-fulfillment/confirmed-shop-closure.png) · [PostgreSQL output](../evidence/general-fulfillment/postgres.tap) · [Focused suite output](../evidence/general-fulfillment/focused.tap) · [Verification summary](../evidence/general-fulfillment/checks.log)

Delivery is ready for Agent 2. Repository receipt, source integration, exact integrated-revision verification and work-package acceptance are pending.
