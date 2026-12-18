# Search journey reference and UI lock — 2026-12-19

Use the owner's 77.5-second screen recording (ScreenRecording_12-19-2026 02-10-33_1.mp4) as the interaction reference, not as a source of proprietary artwork, copy, branding, or exact visual styling. The Wantiss theme, Inter typography, existing navigation routes and CMS copy remain authoritative.

## Recording timeline and implementation

| Recording | Observed flow | Wantiss behavior |
|---|---|---|
| 0–12s | Home search, native keyboard, text + image history, expandable history, suggestions, category rankings and scrolling | Existing real search entry and direct library picker retained. Native entry focuses input; native voice shortcut explicitly guides keyboard dictation instead of claiming a speech engine. |
| 13–16s | Guide suggestion opens results, article begins as a compact preview | Guide opens in the same results surface, with live results and product examples under the unchanged query. |
| 17–27s | Expand, scroll article, see examples, tips, feedback, sharing, related questions; collapse | Independently scrollable article; fixed collapse and close controls; real product taps, existing feedback and accepted-friend sharing; collapse returns to preview. |
| 28–42s | Preview and refinement row, select related term and adjust result filters | Related terms query the market RPC, retain original header, and All returns to original results; category/color/sales/newest/stock filters remain server-driven. |
| 43–51s | Tap result search header, edit and submit a new query | Edit preserves preceding result state on cancel; new search returns to normal results. |
| 52–70s | Switch product/shop/newest/content destinations, result cards and shop product rows | All, Products, Shops, New arrivals; real scoped storefront previews (up to three products), shop link and individual product links. No fabricated platform-specific campaign, livestream/content/video inventory or sales/social counters. |
| 71–77s | More actions sheet, dismiss without changing results | Scoped Wantiss actions for available Home/Messages/Me/Cart destinations, guide share and feedback; cancel restores results. |

## Backend contract

- Existing `wantiss_market_search_v2` and `wantiss_general_shop_discover` are authenticated, market-scoped and catalogue-gated. Shop enrichment only accepts same-merchant, genuine catalogue results, uses four concurrent reads at most and degrades to a real representative when a read fails. Product examples and search rows use existing authorized cover media.
- No database, payment, seller, stock, visibility, checkout, RLS or publication gate changes. No product imports or manufactured rankings. Sparse verified rankings retain honest discovery labels for recent catalogue items.
- Read-only production smoke test: CA market, search 'tote' returned 24 matching products, one category facet, one matching shop, 30 eligible matching shop-preview products and 24 recent matches (bounded response sizes). Anonymous EXECUTE not granted for the search/shop/card functions. These counts are a point-in-time test, not a claim about every market.
- Guide CMS remains editable in all five supported locales under the existing key. Voice shortcut uses keyboard dictation; there is no dedicated speech recognizer. Campaign, marketplace-specific content/video tabs, shareable guide deep links, and native-device acceptance remain separate work. Do not add inactive/fake buttons.

## Owner-approved homepage lock

`HOMEPAGE_UI_LOCK.json` records SHA-256 hashes for the existing homepage-only presentation components: feed, banners/popups, tab selector, bottom dock, search bar, carousel, teaser row and shared home styles/constant files. The existing search CI validates these hashes on homepage/search changes; this is a regression guard, not filesystem or branch protection. Changing a locked component requires explicit owner approval before updating its hash. Root Home screen changes in this task are limited to search state handoff and existing-route callbacks. All unrelated assets and UI are out of scope. Do not change any other owner-completed screen without confirmation.

## Validation

- 58 targeted Node tests passed, including the homepage protection test.
- Actual exported search components mounted with isolated RPC fixtures and external traffic blocked at 320, 390, 430 px widths. Tested entry actions, compact rankings, typed search, direct gallery callback, guide preview/expand/collapse/close, refinement, product and shop navigation, list/grid, filter, and menu actions. Inspected rendered screenshots; fixtures deliberately use repeated licensed project test assets, not production catalogue photos.
- Targeted ESLint reported no errors (existing warnings); TypeScript check passed. Browser tests are not proof of native iOS or Android keyboard, library, sharing or device behavior. Native verification and the live deployed app's authentication/media/feedback write path must still be completed before declaring full production readiness.

## Second pass — remaining catalogue tabs and menu

- The existing All, Products, Shops and New arrivals destinations are joined by Deals, Browse and Content. Tabs are horizontally scrollable and preserve the chosen tab, filters and refinements when returning from a listing. The guide's related-term navigation remains separate.
- Deals selects published, visible products with an active in-stock SKU and either a real catalogue comparison price or a current promotion calculated by the existing server price function. Browse and Content select listings with approved ready media before pagination. Browse can cycle through the actual authorized gallery; Content shows merchant catalogue photos and descriptions, with at most one approved paid/delivered verified-buyer review from the same market. It does not claim to be a video feed.
- More actions includes Search history and Saved products. The saved-products view loads the signed-in buyer's existing saved product IDs and resolves them through market-scoped product cards; it is a navigation shortcut, not a duplicate wishlist management system. No unrelated route or locked homepage component was modified.
- Search entry/metrics and the added search controls have strings in all five Wantiss locales. The existing admin-managed shopping guide content and five-language publishing contract are unchanged.
- Migration `20261218183147_wantiss_market_search_v3.sql` applied to the existing Wantiss project; the original v2 RPC remains available for installed clients. No new tables, policies, payment gates, data imports, or fabricated activity. The CLI was unavailable locally, so the migration filename uses the exact version returned by the deployed database migration ledger.
- Live read-only CA/tote smoke: Browse and Content each returned 24 genuine matching catalogue items and further pages; no matching Deals, and no approved reviews in those returned items at the time of checking. Anonymous access denied; authenticated execute granted. A real sparse result is not substituted with a fake deal or review.
- Native device verification remains outstanding: no live Expo simulator session, and the available previous simulator build is expired and predates this change. The local isolated bundle exported successfully, but browser execution was blocked by the environment's private-source disclosure protection. The new browser assertions are included in the repository's existing search CI. Do not claim native acceptance or full production release readiness from fixtures or read-only SQL verification.
- Shareable guide deep links, real product shopping videos and dedicated support/report navigation remain outstanding. They require actual supported capabilities and routing; no placeholder action is exposed.

### Re-audit: guide and search results
- Author-authored, localized bag, clothing and footwear advice extends the existing shared shopping guide CMS keys. Unrecognized categories use general Wantiss shopping advice. No AI or inferred product specifications.
- Preview includes the first substantive advice and the live product examples. Expanded guide and results share a vertical scroll; the related terms and filters remain sticky. Refinements keep the original guide available.
- Search v4 is an additive, authenticated endpoint: compact paid/delivered 30-day product sales, approved buyer review aggregates, ready-photo count and actual recent publication status. Deals are verified against current active in-stock SKU prices. Older RPCs remain intact. Missing activity is never invented.
- Content/Browse use compact columns, gallery controls, genuine product photos/reviews; no video feed until an authorized published product-video source exists. The action sheet has two rows, with real order navigation, account/market-local viewed IDs (current cards rehydrated via the catalogue, clearable), and owner-scoped support/report requests.
- Shared guide text remains text, not an installable share link; no desktop shortcut or third-party AI integration is implied. Native device interaction still needs acceptance testing.

### Follow-up: single guide entry and route-specific result controls
- Only suggestion index zero (first column) displays Shopping guide. Ordinary search results have no guide shortcut in the header; the photo picker remains inside the search field and the existing ascending Wantiss signature dots open the action sheet.
- Guide preview begins with substantive localized advice, followed by genuine catalogue photos. Closing it preserves the guide-origin refinement journey, not the normal-search tab row. Editing and resubmitting the query enters ordinary results again. Guide-specific deals/new-arrivals controls and shop-only deals are backed by existing market search parameters; the Browse and Content tabs use their own compact controls.
- Market-specific discovery tabs can appear from the suggestion response before the rankings request completes. Verified rank rows publish immediately, and recent catalogue rows supplement sparse metrics without invented ordinal ranks. Account/market-scoped suggestions and trending terms cannot leak into another market.
- Homepage lock and design files are unchanged, as are the existing admin CMS content and Supabase schema. Live read-only discovery was verified to return 18 catalogue rows, two category tabs and ten suggestions in a populated market. Focused tests include one guide entry, partial rank publication and scope isolation; native-device acceptance is still outstanding.

### Follow-up: independent result tab layouts
- The footage at 49–53 seconds shows dense commerce grids rather than bare product tiles. All now uses square covers and Products/Deals taller catalogue covers, with independent two-column stacking and readable titles, actual comparison-price savings, paid/delivered sale counts, verified review aggregates, recent status when available, and a separate merchant action. Browse stays photo-first, and Content uses a distinct product summary/review block instead of pretending catalogue photos are videos.
- At 57–63 seconds the shop list uses storefront headers and three-price photo strips. The existing authorized storefront discovery RPC now supplies genuine preview rows and total visible listings; the existing community RPC supplies aggregate seller ratings only when there are verified ratings. Merchant-name initials are used because the search contract does not expose a logo. Enrichment is bounded and progressive; failed enrichment never fabricates or removes a valid shop.
- New Arrivals keeps the recent-only market filter enabled, uses a compact catalogue grid for genuine matches and provides a centered, refreshable empty state when there are none. New tabs start in their own default grid instead of inheriting another tab's list layout.
- Read-only production check for “tote” in a populated authorized market: 24 product results plus further pages, 1 matching storefront, 633 visible shop listings, 30 storefront matching products, 24 recent results, 24 product metadata rows and zero verified seller ratings. Do not manufacture additional merchants, ratings, delivery benefits, fake promotional badges or empty states to match reference content. No schema or homepage lock changed. Native acceptance still outstanding.
