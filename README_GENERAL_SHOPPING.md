# General shopping update — 2026-12-18

This update covers General Live and the Shopping Preview in Wantiss.

- Home product images no longer display the redundant expand arrow. Their primary tap and the Showcase dock still work.
- New-product badges expire 14 days after first publication. The 30-day New Arrivals calendar remains unchanged.
- Structured SKU choices group design/color separately from size and resolve the exact available variant. Linked variant photos, real prices and stock remain authoritative. Unsupported combinations cannot be added.
- Storefront and search Save actions share the collection chooser. Large saved-product and cart reads are handled in bounded batches.
- Existing applied General migration history has been reconciled in source control.

Validation: TypeScript, lint, 49 focused General contract tests and migration uniqueness passed. Shopping Preview has seven pre-existing failing tests; native device and commercial acceptance remain open.

General browsing is connected. Payments, fulfillment, operational group-buy and vouchers, and remaining social-commerce parity must be verified before a commercial rollout. No commercial gates were enabled, and no customer charges or test orders were created.

See the [General shopping parity audit](docs/general-import/SHOPPING_PARITY_AUDIT.md#december-18-2026--independent-main-and-production-audit) for the route-by-route findings. The existing historical root README was preserved.

## Follow-up — image search, fulfillment and order review

- Gallery Find similar uses actual selected-photo pixels. Cart Find similar uses the visible listing's published cover; a removed listing with no authorized image uses an explicitly labeled text-related search instead. Home camera/photo search also supports General visual results alongside the existing exact-listing lookup.
- A scheduled, bounded indexer backfills published catalogue photos and keeps new or changed media indexed. Results are market-scoped, ranked by pixel fingerprint and mean color, and report incomplete index coverage. This is approximate visual similarity, not semantic recognition or an external shopping search. Shopper query images are resized and processed transiently, never stored by the search service.
- Buyers can check real delivery availability and fees for their saved address, and eligible registered-store pickup, on product, preparation, cart and review screens. Business Space identifies the rate's market and supports editing an existing fee. Rates and pickup must be configured by actual merchants; no default shipping or pickup records were invented.
- Add to cart and Buy now open their option/purchase pages independently of payment gates. Available, selected cart lines and a direct buy can be reviewed with real prices, quantity, addresses and fulfillment even while payment is disabled. Only actual stock-valid, permitted cart selections can be saved; the order review does not create an order, reserve stock or charge money.
- Verified production: index worker processed published images; similar results exclude the source; cart insert/read succeeded in a rolled-back acceptance test. Payment, checkout and settlement remain disabled and no test cart/order or fulfillment records persisted.
- 54 focused General tests passed, full/scoped TypeScript passed, lint had zero errors; 150/157 existing design-preview tests pass (same seven existing failures). Native interaction and positive delivery/pickup acceptance with merchant configuration and a saved address in a published shopping market remain outstanding. The root historical README is preserved; this file records the General updates.
