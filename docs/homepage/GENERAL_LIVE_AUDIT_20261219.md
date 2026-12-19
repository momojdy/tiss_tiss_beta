# General live experience audit — 19 December 2026

Scope: customer General shopping and its merchant-side integration. Keep the Wantiss visual identity and the separate design-preview screens. No demo data, global theme rewrite, or production payment flag change.

## Corrections

- Followed and similar shop directory: 0.5 dp thumbnail outline, 14 dp Inter regular shop name and section headings, smaller regular price labels, an untruncated See more action, no repeated update/shop-total footer; keep existing compact black row menu with thin outline icons.
- General route typography: shared commerce styles receive regular-weight treatment only under the live provider; heavy styles are capped at 20 dp, light/medium weights and color/layout tokens otherwise retained. General-specific category, variant and chat styles also softened.
- Universal header menu: product, Showcase, shop storefront, arrivals, search and shop-thread use the existing Wantiss signature palette menu and route to host destinations; directory already did. The per-shop contextual menu remains distinct. Native product/share actions retained, storefront share moved to a small icon, saved-product privacy action remains available on the product screen.
- Purchase preparation and review no longer expose unavailable sample voucher/payment choices or a note editor that could imply it reaches the merchant. Real voucher choice remains available when checkout is eligible. Legitimate empty/loading/error/disabled states remain visible.
- Upcoming replaces the customer-facing Favs Preview label; backend filter IDs remain unchanged. No design-preview fixtures removed. Unavailable shops no longer open an alert in lieu of a storefront.

## Backend and navigation traced

| Surface | Existing production integration | Finding |
|---|---|---|
| General browse, categories, search, arrivals | catalogue state, scoped product/card reads, real categories and arrivals | Account/market catalogue visibility gates remain authoritative; no demo rows. |
| Favs updates, reactions, comments, publication/moderation | Favs feed, engagement, comment, publish, report and moderation RPCs | Uses live merchant/product identifiers; external broadcast URL validated; no in-app stream host added. |
| Followed, recommended, frequent, purchased, fast delivery, similar shops | shop directory/read assets/group/action RPCs and scoped history | Filters/paging, follow/unfollow and similar results wired; storefront entry still depends on at least one available product. |
| Saved and wishlist privacy | preferences, collections, accepted-friend wishlist | Account-scoped live reads/mutations. |
| Rewards | strict WalletPoints | Existing wallet component; no new rewards system or trials. |
| Product, shop, inquiry, customer reviews | product cards, variants, shop discovery, product service/community/review, authenticated shop thread | Connected; reviews depend on eligible orders; no fabricated rating/review. Visual search depends on indexed media. |
| Cart, availability, fulfillment, checkout, order lifecycle | cart-change, server quote, voucher quote, wallet/card begin checkout, orders/actions, fulfillment preview | Real gates and server totals; not proof of end-to-end payment success. |
| Business Space General | merchant publication/inventory, fulfillment areas/pickup, shop opening hours/closures, voucher draft/activation/archive, order handling | Existing merchant RPC workflows; customer eligibility depends on rollout and merchant/market configuration. No new collection-point service. |

## Live Supabase read-only verification

- All 60 distinct public General RPC names extracted from generalCommerce, generalFavs, generalShoppingPreferences, generalShopChat, generalCategories and marketSearch exist and have authenticated EXECUTE permission. No names missing.
- Of 145 public General function signatures, 116 grant authenticated EXECUTE and none grant anon EXECUTE. This is a function/permission presence check, not a proof of row-level authorization for each caller and path.
- Global settings: catalogue_enabled=false, checkout_enabled=false, general_wallet_enabled=false, general_card_enabled=false. Zero markets have checkout_ready=true. Restricted catalogue/pilot visibility is a separate existing path.
- No database rows, payment switches, user data or merchant state were changed.

## Business decisions / launch gaps

1. Public launch: choose approved market(s), verify order/fulfillment/tax/refund/merchant policies, and test the existing payment rails in controlled accounts before enabling public checkout. Current live flags explicitly prevent it.
2. Buyer notes: no end-to-end customer note payload on checkout. Merchant order notes are a separate existing feature. Decide whether a buyer note should be stored per merchant or per order line and exposed in merchant order handling; then implement it in the quoted/atomic order contract.
3. Direct buy with multiple selections or add-ons remains review-only; the existing cart path handles grouped checkout but the direct review is explicitly gated. Decide whether to atomically transform direct review into a cart/quote or extend the direct checkout contract.
4. A shop without an eligible representative listing cannot open an independent storefront. Decide whether shops should remain navigable with an honest empty catalogue; that requires a scoped business-ID storefront contract.
5. End-to-end certification still requires authenticated buyer and merchant test accounts, a permitted market, approved test inventory, vouchers, local delivery availability, WalletPoints balances and order/payment tests. Visual search requires index coverage and broadcast links rely on external providers. No transaction was placed by this audit.

## Style findings

Keep Wantiss's regular Inter typography, pink/magenta actions, existing gold search outline, dark/light colors, thin line icons, compact context menus, and varied layout. Avoid repeated totals/updated dates, heavy typography, truncated buttons, decorative labels and large unrelated action sheets. Use status text only when it communicates real availability, failure, legal/payment conditions or an actionable next step. The consumer style changes are confined to live General. Existing merchant Business Space forms have their own shared layout and explanatory operational copy; a complete on-device merchant typography pass remains to be done, not a redesign of other features.

Verification: General automated tests cover navigation contracts and business safeguards, but source inspection, RPC name/grant inspection and type checking cannot establish pixel fidelity or prove an authenticated device payment/merchant lifecycle. Do not label General publicly production-ready until the rollout and test gaps above are closed.
