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

## Follow-up — live purchase parity and private supplier import

- Product Details summarizes structured option axes, never every SKU combination. The same picker shows verified appearance thumbnails in a grid/list and separate size chips; real unavailable combinations cannot be selected. Cart and review use a selected SKU's linked image where available.
- Buy now uses the approved checkout preparation layout (multiple variants, vouchers row, merchant note, shuffle/select recommendations, disabled payment methods). Add to cart retains the shared variant selection, vouchers presentation and actual account address. Real catalogue recommendations are limited to available single-SKU items in the same market and currency; no illustrative discounts, shipping fees or add-ons are substituted. Direct review retains the exact selected SKU quantities and add-ons, and notes are review-local, not transmitted. Review metadata that is not supported by order placement keeps payment blocked.
- The staged Apify importer now records supplier SKU identities in editable draft rows while leaving merchant prices and stock unconfirmed by default. Source option groups use exact provider property IDs, and unique supplier SKU image URLs are included in the source gallery. A guarded publish-time mapping binds already-saved, verified source media and option values to the matching live SKU; no products were published to test it.
- The real Highshop unpublished supplier test returned 60 SKUs (six appearances and ten sizes), five gallery photos, six distinct variant photos and 20 description-image references. All six variant photos and all five gallery images were saved with verified source provenance; 13 description images fit in the existing 24-photo cap. Supplier WebP responses were converted to JPEG before upload; end-to-end automatic WebP conversion remains open. Supplier inventory is capped, not confirmed merchant stock. The test draft remains private.
- The existing shirt gallery provided only two accurately matched Headphones appearance photos. Those images were linked to its 16 color-and-size SKUs; the other four designs do not have source photos in the existing gallery.
- Validation: 58 focused General tests, TypeScript and configured lint passed. Exact protected purchase-sheet source reversal passed. Unrelated pre-existing preview failures, native-device testing, end-to-end authorized future publication, real voucher redemption and transmitting note metadata into orders are not yet accepted. Payment remains unavailable.

## Follow-up — 48 photos, supplier fit guidance and media performance

- General drafts, photo ordering and the published catalogue allow up to 48 photos; original byte limits, per-plan allowances, authorization and media rights are retained.
- Highshop's SENMA shoes were published as one listing in Haiti (primary), Dominican Republic, USA and Canada, excluding the Philippines; 31 authorized photos, 60 linked SKU photos, 15 units per SKU (900 shared units), USD retail prices unchanged. Delivery and payment gates remain disabled.
- The live Size tab appears only when a seller records explicit chart data for actual SKU sizes. The shoe chart uses internal shoe length, not foot length; 39–44 have documented lengths and unlisted measurements are not guessed. For a verified supplier chart, enter an exact description line such as `Supplier size chart — shoe internal length (mm): 39=245; 40=250.` or `Supplier size chart — height/weight (cm/kg): S=155-165/45-55; M=166-175/56-65.` The source chart is merchant-maintained, not automatic OCR or a universal sizing prediction. Recommendations only resolve a valid in-stock SKU with the chosen appearance.
- Private media galleries are signed in one Storage batch instead of one request per image. The signed URL's five-minute expiry and visibility checks stay unchanged. The scoped gallery reader deduplicates requests, reuses the authorized cover and prefetches the first photos. Remote previews use memory-cached Expo Image; local preview assets retain their existing renderer. Hero and full-screen galleries load the current image and neighbors, thumbnails are bounded to nearby scroll ranges, and description media loads as the reader approaches Details.
- These are targeted improvements, not a measured claim of instant network loading. Native-device cold/warm timing and shipping a mobile update still require separate acceptance.
