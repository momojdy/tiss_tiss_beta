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
