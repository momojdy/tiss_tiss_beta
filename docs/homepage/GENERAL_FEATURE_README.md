# Wantiss General — homepage, General Content and consumer design programme

**Authoritative working register | Updated 2026-12-07 | Repo:** `momojdy/tiss_tiss_beta` | **Branch:** `main`

**Current mandate: DESIGN REVIEW / INTERACTION PROTOTYPING ONLY.** This document records what exists, approved founder requirements, what remains a non-production simulation, and the next **design** acceptance tasks. It does not grant permission to deploy, expose any new feature publicly, run a live migration, enable paid promotions, or build a new backend without approval. Work directly on `main` only; never create branches. Avoid unnecessary UI changes. Preserve Wantiss visual identity and functioning feature routes.

This is the **General experience README**, covering Wantiss Home and the **separate General Content feature**. These are **not synonyms**: Home is the shell/gateway/distribution surface; General Content is an independently vendor-listed feature that publishes its own material. The existing root [README](../../README.md) and dated [homepage documents](./) preserve all historical phases and remain evidence; this file consolidates the current design direction rather than rewriting history. When an old roadmap says “mixed-content universal marketplace feed,” the later founder-approved separation and geographic restrictions below govern.

## 1. Design vision and non-negotiable founder decisions

1. **Wantiss is a super app, not a Taobao clone.** Borrow observable interaction sophistication and information density, not Taobao branding, palette, native internals or unverified recommendation algorithms. Preserve Wantiss feature identities, fonts, search, animated slogans, original carousel, banners, floating feature menus, bottom navigation and the established host architecture. No oversized headers, unnecessary containers, arbitrary new tabs, ornamental sections or generic marketplace redesigns.
2. **General Content is a first-class feature**, listed in the vendor/Business Space feature selector alongside Goodies, Globiz, Stays and other independent features. It will have its own content authorship, vendor eligibility, permissions, draft/review/publish/withdraw lifecycle, CMS/admin management and region targeting. Its exact vendor entitlements, publishing product, commercial model and content taxonomy are **not yet approved implementation specifications**. Editorial, cultural, lifestyle and promotional examples are illustrative unless explicitly confirmed.
3. **Home remains the super-app gateway and a curated, region-aware discovery surface.** Ordinary Goodies, Globiz, Stays and other feature catalogs belong to their respective features. Only a **small founder-approved subset** of source features may provide explicit **featured** products/listings to Home; publication in a feature alone does not qualify a listing. Eligible source features, ranking, frequency, paid placement and ratios remain approval decisions, not hardcoded assumptions. Source features retain their own pricing, inventory, permissions, detail navigation, availability and purchase authority. Intentional editorial links are allowed without ingesting whole source feeds.
4. **Regional eligibility is mandatory.** A restaurant promoted in the Philippines must not be served to a Haiti homepage feed, including through a paid campaign. Active Wantiss shopping market, geographic relevance, publication/feature release and source availability must govern the final distribution. Server-side filtering and market/authorization-isolated caches are future production requirements; the fixture preview **does not prove them**. Do not use a foreign-market fallback to disguise an empty local feed. Market, language and currency are distinct concepts. Existing approved shopping markets include Haiti (HT), Dominican Republic (DO), Philippines (PH), USA (US) and Canada (CA), subject to the live listed market catalogue; the existing location flow defaults to listed Haiti when detected location is unsupported.
5. **Design completeness includes every state**, not merely populated screenshots: initial loading, refresh, partial load, pagination, empty, offline, error, unavailable, permissions/release-denied, stale source, invalid/deleted data, out-of-stock and expired campaigns. Preserve attractive pink/yellow/neutral fallback surfaces with meaningful recovery rather than fake sellable products or a bare white page.
6. **Do not confuse a sample with a published merchant offer.** Demonstration prices, vouchers, ratings, “sold” labels, buyer avatars, groups, editorial stories, videos and delivery promises must remain explicitly fictional. No simulation may reach a real cart/order/payment/Wallet write.
7. **Stage gates:** design inspection and limited UI polishing now; later, only with explicit founder approval, verify consumer/vendor/Admin/source contracts and architect production distribution. No backend/schema/permission/release-policy change in the present design package. No deployment.

## 2. Audit scope and evidence quality

**Repository state personally read via GitHub on 2026-12-07:** `main` at `2109d4708e5e3b10d251522d66c96685889a689a` before the scoped group-card tint; source of this documentation and tint is subsequent main commits. Read current `README.md`, `AGENTS.md`, full recursive repository file inventory, relevant Home composition/search/market/shortcut/channel/discovery files, key preview modules, dated Home preview/visual/phase-3/phase-6/checkout group-buy docs, targeted test source and latest Actions results. This is primarily a **static source and recorded-CI audit**. No installed-app physical-device acceptance, fresh end-to-end run, new Supabase read, current Tiss Admin source audit or seller-account walkthrough was performed. Historical documentation is identified as reported evidence, not independently re-run evidence.

**Recorded Actions at audit baseline** `2109d470`:
- [TypeScript and Expo build checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47681634603): **success**.
- [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47681634662): **success**.
- [Home gesture browser validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47681634588): **failure**. The browser fixture timed out waiting for `gesture-fixture-status` to become visible after the export succeeded. This does **not** establish a native gesture failure and must be investigated; never relabel the overall baseline CI “all green.”
- CI results above apply to that **baseline**, not automatically to subsequent tiny visual/docs commits. Check their own runs separately. Static code inspection is not a substitute for executing tests.

The separate Taobao screen-recording audit inspected a 148-second, 510×1108, 30fps recording (4,440 frames) with all-frame chronological overview and selected enlarged frames. Its documented observed concepts include immersive product-to-product browsing distinct from horizontal media paging, full detail/gallery/review/store/chat routes, saved state, contextual purchase/variant sheets, shop credibility and return-to-feed context. Exact physical gestures and backend behavior were **not** established by the screen recording. The later independent audit added the favorite-state cross-screen discrepancy; do not assume favorite persistence just because one surface changes. The other chat's repository/API assertions and 690 proposed application checks are **proposals/reports**, not verified production achievements in this README.

## 3. Existing Wantiss General/home foundation — inspected source

| Area | Current implementation evidence | Design/production boundary |
| --- | --- | --- |
| Real Home composition | `src/screens/Main/mainHomeScreen.tsx` hosts channel selector, search, market chooser, expandable category carousel, teaser, lavender banner, Home feed, popup, bottom nav, feature-entry notices and preview journey. | Must remain structurally stable; do not replace with a new app-wide navigator. |
| Original branding and geometry | `home/homeConstants.ts`, `home/homeStyles.ts`, `MainDragCarousel.tsx`, `HomeCarouselStage.tsx`, `MainPromoBanner.tsx`, `TeaserRow.tsx`, `BottomNav.tsx`. | Shared 244dp category+teaser stage is designed to prevent banner jumping; preserve current behavior, palette and typography. Existing feature three-dot floating-menu behavior remains feature-scoped. |
| Markets and geography | `home/MarketSelection.ts`, market catalogue/device-country/preference modules, `home/ConnectedMarketEntry.tsx`. | Market selector exists; this does not yet supply production General Content audience controls or guarantee featured-listing regional eligibility. |
| Channels, state & scroll | `homeChannelSelection.ts`, `homeChannelContent.ts`, `HomeChannelScrollView.tsx`, `homeScrollMemory.ts`, `HomeFeed.tsx`, `HomeStateSurface.tsx`, `homeStatePresentation.ts`. | Existing state designs, scroll/cache scopes, offline and recovery architecture should be reused, not duplicated. |
| Search + scan | `home/SearchBar.tsx`, `HomeSearchCapture.tsx`, `HomeSearchResults.tsx`, `homeSearch.ts`, `homeSearchHistory.ts`. Slogan sequence is **Wantiss → Sell Joy → Buy Happiness**; maintain its established font/style. | Source search has gated Goodies and Stayz paths; preview search uses local examples. Unapplied migrations and disabled release gates prevent calling these general public search capabilities. |
| Feature shortcuts | `home/MainDragCarousel.tsx`, `homeFeatureShortcuts.ts`, `useHomeFeatureEntry.ts`, Goodies-specific shortcut. Visible unavailable icons show explanations. | Keep original feature homes and entry restrictions; an icon's presence is not commercial release authorization. |
| Existing gated discovery | `useGoodiesDiscovery.ts`, `GoodiesDiscoveryCards.tsx`, `homeGoodiesDiscovery.ts`; also `useStayzDiscovery.ts`, `StayzDiscoveryCards.tsx`, `homeStayzDiscovery.ts`. | These are **source-specific** gated adapters, not General Content or an approved general merchandising mixer. In `mainHomeScreen`, For You can use Goodies and separately append Stayz results when gates allow. This needs a design-architecture reconciliation before any wider Home source admission. |
| Content/CMS | `useHomeContent.ts` and shared Home content copy/surface contracts; [Home visual state restoration](HOME_VISUAL_STATE_RESTORATION.md), [Home carousel anchor](HOME_CAROUSEL_PROMO_ANCHOR.md). | Existing Home presentation CMS is not the same as a fully independent General Content vendor publishing system. Admin live parity not rechecked in this pass. |

**Important reconciliation:** The root README is an accumulated chronological change log. Its early “next step” or “blocked” declarations can be superseded by later source/test entries (e.g., Phase 3 code authored later but live migrations not applied). Always distinguish **implemented source**, **recorded tests**, **live migration status**, **public release status**, and **design approval**. The founder's 2026-12-06 General Content separation has priority over historical blanket mixed-content wording.

## 4. Consumer design preview — implemented source, not live commerce

The current development Home preview is activated by default under `__DEV__` through `useHomeDesignPreview.ts`; the small `HomePreviewModeBar` offers **Exit preview** and **Open preview**. Normal Home remains as the fallback. Preview state is held in memory and resets across account/market scope changes, reload/unmount; it does not grant source listing permissions or implement a production marketplace.

### 4.1 Homepage visuals and feed

- [`DiscoveryPreviewFeed.tsx`](../../src/screens/Main/home/discovery/DiscoveryPreviewFeed.tsx) displays **48 illustrative original item identities** in two columns; product images and metadata are from `previewCatalog.ts` and bundled `src/assets/home-preview/` JPEGs, not vendor inventory. [Preview documentation](HOME_DESIGN_PREVIEW_20261206.md) records 96 JPEG files, 110 media references and eight still-poster live configs. Multiple seller-specific **mock offers** for a deliberately cloned item are separate local demo identities, not automatically identified equivalent real SKUs.
- The **For You** channel starts directly with a product grid, without an extra heading, duplicate search/cart controls, filter rail or decorative Showcase callout. Other channels may retain their interactive category and sorting controls.
- Home cards use the approved **pink/yellow alternating pattern down both columns with opposite starting colors**, carrying the background through both photo and description. `PreviewPrimitives.tsx` currently insets main Home photos 10dp inside their colored outer frame, without changing their outer masonry footprint; search/store cards remain uncolored. Compact title / clearly demo-labelled deal-or-voucher / price-original-price / sample-picks hierarchy is present.
- The tile's primary action enters seller-offer immersive browsing; a separate accessible compare icon also enters that offer flow. The bottom **Showcase** control enters global discovery. These **two scopes must stay distinct**.
- Preview teaser and lavender promo banner reuse the original Home layout and give visual samples of Featured Picks, Flash Deals and **General Content-style** story tiles. They are NOT live campaigns, vouchers, rights-cleared editorial inventory or geographically approved promotions.

### 4.2 Immersive, product and seller journeys

| Preview surface | Inspected implementation | Explicit limitation |
| --- | --- | --- |
| Immersive seller-offer / Showcase | `PreviewMediaScreens.tsx`, `previewImmersiveFeed.ts`, `PreviewMerchantControls.tsx`, `PreviewBookmarkIcon.tsx` provide vertical snap/next-item peek, horizontal image paging, seller identity and follow, persistent small commercial dock, floating three-dot utility/share menu, related browse append and contextual route return. | 3 synthetic merchant offers per base product and recommendations are local fiction; not production SKU equality, ranking, seller data or networking. Preserve distinction between images, seller offers and broadly similar items. |
| Screenshot-related suggestions | `PreviewScreenshotSearchSheet.tsx` displays current item's photos, local similar items and sample sellers. | Native screenshot notification does **not** provide the captured bitmap; this is **not** screenshot-image recognition and does not establish visual-search accuracy. |
| Product detail | `PreviewProductScreen.tsx` supports gallery/fullscreen, thumbnail/variant rail, sample price and voucher copy, service/delivery sheets, save, cart/buy options, reviews, shop, seller support, long description and related items. Sticky product-section tabs appear after hero scroll, not as an intrusive always-visible bar. | Price/rating/review/shipping/product descriptions are fixtures; no verified product-authoritative SKU repricing, stock, fulfillment or review provenance. |
| Shop-specific recommendations | `PreviewProductDeepSections.tsx` displays dense three-column recommendations from the **same mock seller** with sort tabs; store catalogue separately displays its own demo items. | Sales counts and scores are examples; general discovery and seller-only recommendations must remain separately labeled. |
| Clothing-only size help | Local editable demo height/weight and fit preference, size sample matrix and expanded table, selecting only values in the item's own Size option. | Illustrative—not medical/size advice, true seller dimensions, virtual try-on, camera, AR, body detection or buyer-data persistence. Hide on non-apparel/unsupported size types. |
| Seller chat | `PreviewSellerChatScreen.tsx` shows seller/product context, suggested prompts, keyboard and “send” simulation. | **No message is sent.** Real messaging/notification/chat entitlements must be reused only after future approval. |
| Save/follow and contextual menu | `useHomeDesignPreview.ts` holds favorite/follow state per preview session and `PreviewMerchantControls.tsx` renders share, follow, seller, compare, help and explanatory controls. | No persisted favorite, seller-follow relationship, real external share, or live scoring entitlement. |
| Live room | `PreviewMediaScreens.tsx` shows still-poster live previews with local mute/like and explicit product-selection navigation. | No video stream, audio transport or real shopping broadcast. |
| General Content story sample | `PreviewStoryScreen` renders demo editorial with explicit selected-product deep links. | Does **not** implement General Content feature vendor onboarding, CMS, moderation or region filtering. |

### 4.3 Cart, checkout, group purchase

- `previewState.ts`, `PreviewCommerceScreens.tsx`, `useHomeDesignPreview.ts`: session-only cart with normalized option choices, same-selection merging, quantity controls, demo subtotals, address entry/validation, example address and a **Finish preview** state clearly stating **no order placed / no payment taken**. Do not connect demo IDs to actual source commerce.
- [Wallet-only group-buy preview](WALLET_ONLY_GROUP_BUY_PREVIEW_20261207.md): **six explicitly selected sample products**, each with six fictional sessions and **two illustrated sample avatars per row**. The section shows two compact 48dp rows at once; list advances every 3.9 seconds, pauses nine seconds after touch, respects reduced motion and app visibility, with red inline countdown and compact text-only **Join**; no filled Join button or bulky extra card.
- **Founder-approved visual follow-up 2026-12-07:** the **whole existing group-buy section/card** (including avatar rows) now uses extremely faint pink `#FFF8FC` rather than white. It retains the <=0.5dp outer outline, 6dp radius, existing padding, 48dp row geometry, avatars, countdown, price and Join control. This is a tiny **design-only** change in `PreviewWalletGroupBuy.tsx`; visual/device signoff remains open. No other UI restyling.
- Group joining is **Wallet-only**: no credit/debit card, cash or split-card fallback. `PreviewWalletGroupBuy.tsx` **reads** authenticated `wallets` balance and eligible USD→PHP FX from existing Supabase; it does not write the wallet. The preview fails closed for missing user, wallet, quote, insufficient funds, expiry and duplicate session. Any resulting “participation” is memory-only; no financial reservation, group reservation, debit, order, transfer, settlement, refund or payment. **This is not wholly offline**, because of those read-only checks. Previously reported absence of active rates must be reverified before any real-account expectations.
- Existing Goodies group-cart is not proof of server-authoritative discounted group-buy settlement. Production atomic holds/FX locks/anti-race controls are not authorized in this design phase.

## 5. Visual and interaction rules to protect

**Do not make unnecessary UI changes.** Keep current Wantiss fonts/weights and headings, current magenta/cream/pink/yellow/neutral choices, original slogan order and timing, low-profile thin outlines, proportional images, content density and simple typography. Preserve carousel's category gesture interaction and fixed promo stage, original footer's transparent/mirror intent and navigation animation, and floating three-dot controls **only in their feature context** with their approved visual and accessibility behavior. Avoid introducing Taobao-specific orange branding, giant headers, stacked promotional cards, rainbow categories, extra seller count rows or a new main navigator. Do not silently remove visual richness from empty/loading/error states.

Behavioral design goals informed by the recording: image-first discovery; distinct vertical listing vs horizontal image navigation; thumbnail/gallery and variant correspondence; compact conditional sticky tabs; seller-specific storefront, chats and explanations; correct nested overlays and back priority; restore scroll context when returning; avoid touch arbitration conflicts; preserve meaningful accessibility labels, device safe areas, text sizes, keyboard and reduced-motion options. **Observe and verify** these, rather than assuming an implementation mimics all Taobao internals.

## 6. Status register — distinguish what is true today

| Feature/requirement | Status on 2026-12-07 | Evidence / limitation |
| --- | --- | --- |
| Main Home shell, market selector, feature shortcuts, carousel and branded fallback states | **Source implemented**, native signoff open | Existing source + dated phase docs; existing functionality must be preserved. |
| Populated 48-item Home design and pink/yellow two-column cards | **Design preview implemented** | `DiscoveryPreviewFeed`, `PreviewPrimitives`, sample catalog; not live regional listings. |
| Immersive/global and seller-offer browsing, product details, seller, chat, stories, live poster, cart/checkout | **Design preview implemented** | Related `discovery/` modules; simulation and device parity checks open. |
| Group-buy subtle whole-card pink tint `#FFF8FC` | **Source changed (design only)** | `PreviewWalletGroupBuy.tsx`, corresponding `home-design-preview.test.cjs` assertion; device screenshot approval open. |
| Group-buy Wallet-only check | **Read-only integration + demo participation** | `PreviewWalletGroupBuy`; no money movement; FX availability unverified today. |
| General Content as independent Business Space/vendor feature | **Founder-approved requirement; not implemented by preview** | Root README 2026-12-06 architecture rule; no dedicated feature workflow established in this scoped audit. |
| General Content CMS/editorial publishing and moderation | **Design/approval pending** | Distinct from existing homepage decoration CMS. |
| Regional featured-listing eligibility and Home mixer | **Approved principle; production implementation not accepted** | Existing source-specific Goodies/Stayz gates must be reconciled; fixture feed ignores real regional eligibility. |
| Goodies restricted PH acceptance | **Expired pilot, per recorded evidence** | `PHASE_6_1_COMPLETION_20261205.md`; no permission to reactivate. |
| Phase 3 source search and Phase 6 Stayz/Goodies release | **Gated source code; live migrations/release pending according to dated docs** | `PHASE_3_SEARCH_EXPERIENCE.md`, `PHASE_6_SOURCE_ADMISSION.md`; do not treat authored SQL as live. |
| iOS/Android physical-device and full signed-in Home visual signoff | **Open** | Browser and source tests are not physical device confirmation. |
| Latest baseline Home gesture-browser CI | **Failed before fixture visibility** | Run 47681634588; must investigate separately. |

## 7. Design-only next steps, in dependency order

These tasks constitute the current authorized **design review roadmap**, not permission to build all production systems.

| ID | Next design task | Acceptance evidence / exit condition | Complexity |
| --- | --- | --- | --- |
| GEN-D01 | **Founder reviews actual Expo Go Home** on iPhone/Android in development preview. Capture 320/375/390/430 logical-width layouts and a normal phone viewport; inspect current card colors and new barely perceptible group card tint. | Visual approval or precise discrepancy list; no unintended font, carousel, banner, footer, image or gesture change. | M |
| GEN-D02 | **Interaction walkthrough**: home feed cards, dedicated compare icon, vertical seller-offer pagination, horizontal gallery paging, global Showcase, seller menu/follow/chat, store, save, detail sections/sticky tabs, options, cart, checkout, address, preview completion and return/back stack. | Every visible entry responds; accurate state retention; no accidental purchases; evidence screenshots/videos and issue IDs. | L |
| GEN-D03 | **Group-buy design verification**: entire card softly pink `#FFF8FC`; see both illustrated avatar rows, rotating queue, timer and accessible text-only Join, Wallet-only statement and fail-closed modal. | No extra card, no new background behind each avatar alone, no altered heights/borders/spacing; verify reduced motion/background pause and no card fallback. | M |
| GEN-D04 | **Layout and device QA**: touch arbitration (carousel vs Home vertical; immersive vertical vs horizontal images; group row scroll vs detail scroll); safe areas, overlays, hardware Back, keyboard, large text, VoiceOver/TalkBack and low-end performance. | iOS/Android actual-device records, no lost gestures or clipping, meaningful accessibility order and reduced-motion response. | L |
| GEN-D05 | **Resolve baseline gesture-browser failure** without changing approved visuals merely to appease a test harness. Determine why `gesture-fixture-status` was not visible and rerun targeted checks. | Clear root cause; green reproducible browser CI or documented environment limitation. | M |
| GEN-D06 | **General Content feature DESIGN SPEC**: vendor-listed entry, author studio, content formats, drafts, review states, edit/publish/withdraw, admin preview, promotional editorial and linked source listings. Clarify which content types/permissions are actually approved. | Founder-approved screen inventory, interaction/state matrix and reusable components mapping, with no new backend. | L |
| GEN-D07 | **Home regional merchandising DESIGN SPEC**: isolate General Content vs featured source listings, featured indication, market selection, targeted local and approved global content, empty/expired/withdrawn states, no Philippines→Haiti promotion leakage. | Screen/storyboard variants for HT/PH plus eligible global, disabled-release state and moderation/frequency proposals; specific source-feature eligibility founder decision documented. | L |
| GEN-D08 | **Design parity & consolidation** against full Taobao video audit and original Wantiss screens. Distinguish observable behavior, proposal and non-demonstrated backend. | Stable component and interaction inventory; preserve Wantiss identity; no accidental promises of Taobao recommendation/commerce parity. | L |
| GEN-D09 | **Design checkpoint summary** in this file after each approved adjustment. | Date, exact approved UI delta, changed source path, checks run/results, device evidence, unresolved items and next task. | S |

**Only after separate founder approval:** audit and design vendor/Admin/CMS integration; specify regional source eligibility and permission contracts; independently verify live Supabase and release/migration states; test source publication/withdrawal; implement authorized production infrastructure. Do **not** start these as part of GEN-D01–GEN-D09.

## 8. Test matrix for design acceptance (not a claim of tests executed)

| Surface | Required cases |
| --- | --- |
| Home / market | Loading, empty, partial, error, offline, unavailable, stale, changing HT↔PH, feed retention/reset, no unwanted UI jump, banner/carousel fixed geometry, expanded shortcuts |
| Feed & imagery | 48 fixtures, alternating pink/yellow cards and legible titles, photo insets, correct tile tap/compare tap, 2-column narrow screen, no overflow, no huge blank gaps, correct loaded/saved visuals |
| Immersive | Seller-offer scope vs global Showcase; vertical snap plus next-item peek; horizontal image movement; appended related fixtures distinguished from seller offers; repeated product IDs; overlay/back priority |
| Product detail | Gallery counter, thumbnail selection, price/variant/quantity, conditional sticky tab and size chart, seller recommendations, shop route, review scope, coupon/service sheet, bottom action dock |
| Seller/chat/live/stories | Follow/session state, menu controls, sample chat not sent, still-poster no streaming, explicit story→source handoff and retained return context |
| Cart & checkout | Identical-variant merge, distinct variants, quantity bounds, remove, empty cart, address validation and draft retention, preview finish no charge |
| Group card | Full card `#FFF8FC`, thin outline, unchanged 48dp rows and avatars, inline Join/timer, auto/manual scroll, reduced-motion and background states |
| Wallet-only demo | Signed-out, missing wallet, missing/expired FX, insufficient funds, duplicate/expired group, currency conversion precision, read-only query failures, **no card/split funding and no write operations** |
| Cross-platform/accessibility | Expo Go/native touch arbitration, iOS and Android back behavior, short/long device, dynamic type, focus order, screen reader, reduced motion, keyboard overlap |
| Future production (NOT CURRENT DESIGN ACCEPTANCE) | Verified General Content author/admin publishing, approved featured enrollment, cross-market denial, cache and pagination isolation, source revocation, authorization/RLS and full cross-role acceptance |

## 9. Current limitations, unresolved design/product decisions and guardrails

- **General Content** vendor onboarding, publisher types, revenue rules, allowed featured source features, placement quotas, moderation criteria, advertisement disclosure, cross-country editorial eligibility and exactly how Home products are ranked have **not** been approved in sufficient detail to implement. The prototype must not accidentally settle these decisions by displaying fixtures.
- The current **all-products mock Home feed** is for design visualization; production Home is **not** allowed to become an unfiltered aggregation of every feature.
- Do not infer actual product stock, shop metrics, buyer profiles, discount redemption, provider country, rates, external contacts, payments, recommendation algorithms, image recognition, livestreams, refunds or review provenance from demo UI.
- The group-purchase UI reads Wallet data but does **not** authorize a payment. Do not implement automatic debit/hold, FX fallback, cards or simulated real participation without independent founder approval and backend acceptance.
- Multiple history documents describe earlier alternatives; later approved corrections win (e.g., colored cards through description; alternating down each column; current 10dp image inset; current direct For You grid; present whole-section group-card tint).
- Current root README contains detailed existing-app and commerce-phase history. This new file is **design authority**, not a claim to replace the broader master roadmap or to finish Phase 3/6 production gates.
- No data-model, schema, Admin/CMS, vendor publishing, release or deployment change is authorized by this README.

## 10. Readme maintenance protocol

For each next small, founder-approved design change, log **(a)** date, **(b)** founder instruction and screen, **(c)** exact file/component and limited change, **(d)** before/after measurable geometry and colors, **(e)** tests and real-device screenshots, **(f)** untouched architecture/permissions, **(g)** outstanding defects and next ID. Only work on `main`; do not create a branch, open a PR, deploy or silently change unrelated UI. Keep preview synthetic and conspicuously labeled until production contracts are separately approved.

**Current checkpoint:** scoped group-card tint `#FFF8FC` and protective assertion committed on `main`; this README added for audit/design handoff. **Next task: GEN-D01 and GEN-D03 visual inspection in the actual development application**, then GEN-D02/D04 interaction QA. No further automatic UI redesign.

### 2026-12-07 — Scoped group-buy visuals and vertical-variant rule

- The group-buy card now has 16dp **external** side margins and each 48dp group row has 4dp inner side padding; existing full-card #FFF8FC tint, 12dp internal card padding, avatar overlap, countdown and Join text are preserved.
- Replaced illustrated avatar art with seven locally bundled photographic **sample** headshots (MUI demo media; image-rights review required for any public use). No actual group participants are represented.
- The left product-image variant rail is for non-size visual options **such as Color, Combo, Finish, Pack or Pattern only**. Options whose ID or label denotes Size must stay in the regular product option selector and garment size assistant. If only sizes exist, omit the vertical variation rail rather than show size images. The gallery and product option sheet remain available.
- Changes are design-preview-only and require native iOS/Android screenshot/gesture signoff. No backend, CMS, vendor, database, Wallet-write or public release changes.

### 2026-12-07 — Product-detail density and size-rail correction

- Fixed the vertical variation rail with a **runtime-tested visual-option selector**. The previous literal escaped-whitespace pattern failed to reject `choice / Size`; the cotton tee now selects `Color` instead, while a size-only product hides the left variation rail. Size choices, sizing assistance and standard product options remain available and independent of the visual rail.
- Compressed only the product-detail introduction: maintain the original price and sample-price indication; keep the product title to two lines, the tagline to one; place ratings and sample-pick counts in one row; show attributes in one horizontal line.
- Replaced the large pink “A little extra from the shop” main-screen voucher card with a **small gift-icon “Offer” link beside the product title**, opening the **same existing sample voucher sheet**. This is not a real gifting purchase or a redeemable offer.
- Preserve Wantiss brand styling, gallery, fixed buy/cart dock, source-owned pathways, Wallet-only group section and other sections. Native screenshot/gesture acceptance remains open; no backend/database/CMS/release change.

### 2026-12-07 — Voucher is not a gift (founder correction)

- **Voucher and send-a-gift are distinct concepts.** The previous gift-icon **Offer** shortcut beside the product title was a design error and is superseded by this correction; it did **not** implement real gifting.
- The existing **₱50 sample shop voucher** now appears as a **compact, left-aligned ticket/coupon control directly below the price**, aligned with the product title and description. No gift icon, gifting label, send-gift flow, extra banner or right-side title action is shown.
- Tapping the ticket control still opens the **existing voucher sheet** and retains demo selection state; sample vouchers remain non-redeemable and do not modify checkout totals. The sheet title is explicitly **Shop voucher**.
- No other product screen layout, price logic, group-buy, variant selector, marketplace integration or backend flow was changed. Device visual signoff remains open.

### 2026-12-07 — Full-bleed product hero and overlaid controls

- **Design-preview product page only:** product imagery starts at the top of the full-screen modal, behind the native status-bar area, rather than below a white “Product” header and a full-width preview banner. The image stage uses an approximately 1.34:1 height-to-width portrait ratio, capped by 68% of viewport height for smaller screens. Sample price and rating labels remain visible immediately below the image; this change is not a production release.
- **Floating header:** safe-area-positioned back on the left, and Share / Cart / Wantiss three-dot quick menu on the right. Each control uses a compact charcoal translucent rounded-square surface over the hero. The three-dot pattern retains the established unequal `5/7/10` dot diameters from the shared Wantiss contract, rather than changing every feature's dots to Taobao's equal-size icon.
- Back preserves the preview route/overlay stack; Share opens the existing **sample share** sheet; Cart opens the existing preview cart and retains its badge; the three dots reuse the **existing preview merchant utility sheet** with the proper current product, seller, favorite, follow, demo chat and Home actions. No new production functionality is claimed.
- The header remains reachable during scrolling; after the hero is mostly out of view it becomes a slim pale surface and the conditional product tabs sit **below** it, with safe-area-aware positioning and updated section-scroll offsets. Gallery badges and non-size visual variant rail move under the floating controls.
- **No redesign** of the price/description/voucher, Wallet group-buy, existing product gallery data, options sheet, cart/checkout dock, or independent feature navigation. No backend, database, vendor/Admin, payment or deployment change. Native iOS/Android layout, status-bar contrast, touches and safe-area behavior still require screenshot/device acceptance.

### 2026-12-07 — Compact scrolled search and thin product-header icons

- Preserved the full-bleed hero and original compact floating controls while the image is visible. On scroll, the header switches to a light background and **all Back / Share / Cart / More controls lose their backgrounds**, consistent with the founder's Taobao reference; the back icon is plain, not in a rounded grey tile.
- The scroll-only **34dp pale-grey rounded search field** sits between Back and Share, displays the current product title, and navigates into the existing **sample catalog search** with that title prefilled. Back restores the retained product route/scroll, rather than resetting the product.
- Replaced the prior thick icon-font Back (29dp), Share and Cart (25dp) icons with locally scoped **22dp SVG outlines at 1.5dp stroke**, aligned with the existing Arts & Lits back-icon treatment and 44dp touch-area intent. No global icon/theme redesign. The three-dot trigger preserves Wantiss's unequal dot proportions in a compact expression.
- Both header states keep usable press feedback, current preview share/cart/menu actions, cart badge and existing safe-area tab positioning. The product gallery, visual variation rail, product info/voucher, group-buy, purchase dock and all unrelated feature screens are unchanged.
- Product screen/header-source tests and search-route regression checks were added. CI/device visual acceptance must be checked separately; no backend, vendor, Admin, database or deployment activity was performed.

### 2026-12-07 — Rounded product quick-menu background

- The product hero's three-dot trigger now uses the existing Wantiss quick-menu **49×42dp rounded pill with a 22dp corner radius**, rather than the squarer 9dp button radius. The unequally sized three dots and menu actions are unchanged. The scrolled state still has no icon background.
- Scope: product design preview header only. No other header button, layout section, backend, release, database or deployment change; native visual confirmation remains pending.

### 2026-12-07 — Compact product-section tab row

- Reduced the sticky **Product / Reviews / Size / Details / Picks** tab row from a minimum **42dp to 34dp**, changed vertical padding **10dp → 5dp**, and gently reduced labels **12dp/17dp line height → 11.5dp/16dp**. The selected underline, five section destinations and existing Wantiss visual palette remain the same.
- Kept the existing 5dp vertical touch hit slop, conditional size-tab visibility and updated the scroll occlusion to reference the same 34dp height. Back, search, floating quick menu, gallery, voucher, group-buy, pricing and purchase dock are untouched.
- This is design-preview-only; native device height, accessibility sizing and sticky scroll offset verification remain open. No backend, database or deployment changes.
