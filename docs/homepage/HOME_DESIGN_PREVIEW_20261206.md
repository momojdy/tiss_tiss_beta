# Wantiss Home consumer design preview — 2026-12-06

**Status:** implemented and locally verified; ready for design review. **Scope:** founder-authorized consumer design prototype in the existing Wantiss app. **Release status:** development preview only; no application, Edge Function, or backend deployment. Physical-device acceptance remains open.

The founder requested a populated, connected shopping journey informed by the Taobao audit and product-linked live reference, while preserving Wantiss's existing theme, colors, typography, homepage structure, carousel, footer intent, and host architecture. This package makes that consumer journey reviewable with local sample content. It does not complete the production audit roadmap or authorize public distribution of these fixtures.

### Follow-up: direct For You feed

Founder feedback removed the extra “Selected for you” section from the default Home feed. For You now starts directly with all 48 products in recommended order, without the added heading/count, duplicate search/cart icons, category chips, sorting/editorial toolbar or collection Showcase callout. Stored For You filters are ignored so invisible controls cannot leave the feed narrowed. Existing Home tabs, search, carousel, banner, product tiles and colors are unchanged. Other Home channels and dedicated search/store catalogs retain their existing controls. The change passed 137 relevant tests, full TypeScript, scoped lint and the isolated export; the 390px browser check verified direct grid placement, 48 products, product return, channel switching and header search with no page errors.

### Superseded adjustment: teaser photo inset

The earlier 4dp inset affected the separate Featured picks / Flash deals teaser row above the feed. Its browser check verified that row, not the main product photos the founder meant. The supplied screenshot shows the chair on the left and headphones on the right; the teaser has that pair reversed. Its partially scrolled banner also explains why the teaser is outside the screenshot. The unintended teaser inset has been removed, restoring its original photo layout.

### Correction: pink and yellow behind the Home product photos

The actual Home product grid now exposes 5dp of the original pink (`#FBEAF0`) behind left-column photos and yellow (`#FCEFD9`) behind right-column photos. `DiscoveryPreviewFeed` opts into an optional `PreviewProductTile.imageBackingColor`; the shared tile's default appearance remains unchanged for search and shop catalogs. The existing photo frame owns the original aspect ratio and the inner image is inset absolutely, preserving outer photo dimensions and the masonry layout. Product text, prices, badges and navigation retain their existing styling and behavior. The carousel stage, header, banner and scroll-position logic are untouched.

Validation: 124 existing preview/Home regression tests, full TypeScript, scoped lint and the isolated web export passed. Browser checks at 320px, 390px and 430px confirmed all 48 photo backings and no horizontal overflow; all 390px outer photo footprints matched the pre-change measurements. The screenshot-matching scrolled view visibly shows pink behind the chair and yellow behind the headphones. Both product links, Showcase entry/return and retained Home scroll passed with no page errors. The search catalog retained its original edge-to-edge photos. This remains an actual-component browser fixture check, not a physical-device or full signed-in Home acceptance claim. No backend or deployment changes.

### Follow-up: carry the color through the description

Founder clarified that the pink/yellow backing must include the product description as well as the photo. The optional tile prop is now `cardBackgroundColor`, and the existing tile wrapper carries one continuous colored background with an 11dp corner radius. The source label, title, price, seller, rating and description/tag share that surface. Text receives 6dp horizontal and 8dp bottom padding; its fonts, colors, gaps and line limits are retained. The photo keeps its current 5dp inset and original outer dimensions. The separate Showcase action remains below the card. Other catalog and related-product tiles retain their original default appearance.

Validation: 124 existing preview/Home tests, full TypeScript, scoped lint and the isolated web export passed. Browser checks at 320px, 390px and 430px verified all 48 complete colored cards, text containment and no horizontal overflow. The 390px photo footprints remain unchanged. Photo and description taps opened the correct products, Showcase worked, and Home scroll was retained. Search-catalog and related-product tiles retained their original uncolored backgrounds and text padding. No page errors, backend changes or deployment; physical-device acceptance remains open.

### Follow-up: alternate both card colors

Founder requested alternating colors instead of a fixed color per column. Home cards now alternate by their position within each masonry column, with opposite starting colors: pink/yellow for the first pair, yellow/pink for the next, then repeat. The color still covers both the photo and description. Product order, grouping, geometry, styling and actions are unchanged. Full TypeScript, scoped lint, isolated web export and a 390px browser check passed; all 48 rendered cards follow the alternating pattern with no page errors. No backend or deployment changes.

### Follow-up: reveal more of the alternating pink and yellow cards

Founder asked for smaller photos and more visible colored backing across the photo and description, with color alternation retained. Only Home preview cards using `cardBackgroundColor` change: each photo is inset **10dp instead of 5dp** on all four sides inside its **unchanged outer image frame/aspect ratio**; text horizontal padding increases **6dp to 10dp** and bottom padding **8dp to 11dp**. Live/new and saved badges shift onto the inset image, not into the backing strip. The existing alternating pink (`#FBEAF0`) / yellow (`#FCEFD9`) per-row pattern remains unchanged: first pair pink/yellow, second yellow/pink. Original fonts, color values, Home layout, photo frame dimensions, navigation, Showcase action, and plain catalog cards are preserved.

The associated source/mocked-feed regressions check all 48 alternated Home tiles, the revised photo/text inset and that unbacked catalog styles remain separate. GitHub CI and physical-device visual acceptance are recorded separately; do not claim native pixel parity from source tests alone. No backend, vendor, admin, schema or deployment changes.

### Follow-up: compact Taobao-informed Home product cards

Founder feedback identified excess vertical space from the Home-only source/category label, large price, seller line, rating line, tagline and a full-width `Take a closer look` row. Reinspection of the original Taobao video at 00:03 and 00:07 confirms the image-first two-column feed places a short title, promotional detail and price/sales information compactly below the photo; the reference does not require all five Wantiss metadata rows.

**Only Home preview cards** (`cardBackgroundColor`) now show a maximum two-line 12dp title (16dp line height), a single 15dp price row with a condensed original price when applicable, and one 9dp rating/picks line. The unnecessary source label, standalone seller row and descriptive tagline are omitted *from Home cards only*; their data remains in product detail, and search/shop/related-product tiles use the existing full version. The full-row Showcase CTA becomes a small separately accessible expand button over the photo with a distinct handler, preserving product-detail taps without adding another text row. All 48 demo items, staggered grid, 10dp inset photo, 10dp horizontal text padding and alternating original pink/yellow card surfaces stay. No Home header, carousel, search, typography theme, bottom navigation, backend or data contracts are altered.

The product/detail and Showcase actions must be tested independently on real devices to check touch priority and accessibility. The source regression covers both action handlers, all 48 card associations, presence of the compact styles and absence of the long external CTA. Runtime tests and CI status must be reported separately.

### Follow-up: Shopee-inspired compact promotion line and smaller price (visual preview only)

The founder provided a Shopee feed screenshot showing the information sequence **photo → maximum-two-line title → voucher/promotion → price, previous price and sold-count on one tight line**. The earlier Wantiss Home-only change left cards feeling too empty and the 15dp bold price too prominent. Keep Wantiss's existing pink/yellow alternating full-card surfaces and 10dp inset photos, but revise **only Home preview tiles** as follows:

- The title remains 12dp/16dp and maximum two lines.
- A small magenta-outline ticket/promotion line appears beneath it. Discounted fixture products show the difference between their **existing** sample `originalPrice` and sample `price` as **"Demo deal · Save ₱..."**. The other fixtures show an explicit **"Voucher ₱20/₱50/₱100 · demo"** label scaled to the sample price solely to demonstrate visual space. **None of these sample offers is real, redeemable, or applied to the displayed price, cart, or checkout.** The vouchers are not sourced from the live backend.
- The visible Home price reduces **15dp → 13dp** and weight **700 → 600**. Its crossed-out original price (where available) and the shortened sample-pick count sit alongside it, rather than allocating a separate rating row. Product ratings and full details remain accessible on the product page.
- The bottom card text retains 10dp inset, wraps normally for up to two title lines, and no longer uses the former standalone rating row. The existing separately clickable Showcase photo overlay, product tap, colored backing and every non-Home product tile remain unchanged.

Source tests verify an offer exists for each of the **48** demo products, all offers are explicitly demo-labeled, displayed source prices remain unchanged, and Home-only style/click behavior remains distinct. Native layout and full signed-in app acceptance require separate evidence. This consumer-only change does not touch vendor, admin, Supabase, promotions logic or deployment.


### Follow-up: seller-specific immersive comparison for every Home product

The recording shows distinct seller identities and prices for visually related items (00:16–00:27), without proving an identical hidden SKU or a product-matching algorithm. The Wantiss design preview now demonstrates an **explicitly cloned identical demo item** from multiple sellers, rather than presenting ordinary category recommendations as exact matches.

Each of the original 48 Home items now has two additional independently identified sample merchant offers (**144 total preview-only listing IDs**). Opening a Home product or featured teaser first shows **Other sellers**: three independently priced sample seller listings, vertical swipes between sellers, horizontally swipable photos within each listing, a compact horizontally scrollable seller/price rail, per-seller View product, Save, Live when applicable, and an actionable shop shortcut. In product detail, a compact **Other sellers · compare offers** row reopens that group. The bottom-tab **Showcase** is intentionally preserved as the original broad 48-product viewer.

Only this development preview's model, fixtures and navigation change. A seller-specific offer opens its own existing product detail and shop and has a distinct ID for cart, favorite, options and pricing. Back returns to the retained comparison viewer and the original Home position. The 48 Home products, existing product images, Wantiss colors/layout, General Content and actual Goodies commerce are not changed. No backend, Supabase, vendor or admin operations are connected; all alternative offers are sample-only. Do not promote these fixtures into production as evidence of real-world SKU equivalence or vendor inventory.

The 48×3 merchant ownership tests and navigation/cart regression checks are source and fixture tests. GitHub CI and native gesture testing require separate execution and recorded results.


### Follow-up: continuous related discovery, dynamic merchant header and more options

The founder clarified the original immersive Taobao behaviour and a native-frame recheck at **00:18** and **00:24** confirms a compact merchant/avatar header, Follow, WeChat, cart and an overflow menu, while seller names change between items. WeChat is intentionally **excluded** for Wantiss. The evidence does not establish the underlying Taobao algorithm or an actual endless server feed.

In the Wantiss **development-only preview**, the product-origin immersive view starts with the original seller and two alternate offers for the intentionally cloned sample item. The next entries are other products from the same category, explicitly marked **Similar product** (not identical SKUs), then **More to discover** entries from other categories. Once the user approaches the end of the current list, 12 more fixture-backed entries are appended, with stable unique view keys and a virtualized `FlatList`. This simulates continuous browsing without a network, personalization or a production pagination system; after the 48 source fixtures are exhausted, some sample products intentionally repeat. The independent global Showcase route retains its original 48 starting items and can append more suggestions too.

**Host extraction safety:** `mainHomeScreen.tsx` is restored byte-for-byte to its locked pre-change version. The existing `preview.discover()` with no explicit product ID still opens global Showcase, while `preview.discover(productId)` opens the merchant comparison. This keeps the extraction/hash tests intact. The special teaser's existing direct-product path is preserved as a separate entry point.

The screen header updates to the *currently displayed merchant*: small avatar, merchant name/visit-shop button, local Follow/Following state, local preview cart with count, and a three-dot overflow menu. The popup offers **Visit seller shop**, **Follow/Unfollow**, **Save/Remove saved**, **Compare sellers** (where relevant), **Why this item?**, **Share item**, and **Report listing**. Share/report open explicitly informational preview panels; nothing is sent or reported to external systems. Follow state is per seller, local to the preview and reset on account/market changes. The menu dismisses before normal back navigation, while a product detail or shop route remains a child of the current immersive item and Back restores it. There is no new database, backend, vendor or admin functionality and existing Wantiss colors/typography/feature architecture are retained.

The appended recommendation sequence is a local demonstration, not genuine unbounded inventory. Production will require authorized market-filtered, deduplicated, paginated seller/product candidates with moderation and permission checks. New fixture and source regressions cover 48 original listings, 3 owner-scoped offers per item, stable continuation keys, dynamic header, menu wiring and local follow reset. CI/device gesture acceptance remains separate.


### Visual correction: full-bleed panorama, anchored seller Follow and Taobao-style share sheet

The original Taobao video was reinspected at **00:18, 00:24 and 00:27–00:33**, alongside the founder's screenshot. The revised Wantiss **consumer-only design preview** removes the top seller price-selection rail and the separate hint row. Seller offers still follow one another by vertical scroll; the global Showcase remains distinct. Each item uses full-width, edge-to-edge, horizontally swipable photography (no extra 14dp image padding or rounded photo card), thin segmented media progress, and a compact white commercial/action panel. The vertical list snaps to an item interval **smaller than the viewport** so the start of the next product is visible beneath the first. A top merchant header overlays the image; its Follow button sits immediately beside the merchant name, with the preview Cart and three-dot utilities at the opposite end.

The commercial panel now contains per-listing **Message**, **Save/Unsave star**, **Add to cart** and **Buy now**, plus price, product thumbnail/title and a detail entry. Message opens a clearly non-networked seller-chat mock with an unsent product context card and a local draft. Save changes the local preview favorite state; Add updates only the sample cart and Buy opens the local checkout preview with the seller-specific listing ID/selection. Horizontal gestures change the active listing's photos; vertical gestures move between merchant offers, related products and continued recommendations.

The three-dot control no longer opens an invented small top popup. It displays a dimmed-background **bottom share/utility sheet**, consistent with **F0802–F1015**: a horizontally scrollable sharing/recipient strip, separate independently scrolling navigation and utility rows, and a Cancel control. Demo recipients are non-real placeholders. Messages opens sample seller chat, Cart opens sample cart, Home returns to Wantiss Home, and unconnected actions explain their preview-only status instead of claiming a real share, image save, report, official support event, or completed navigation. WeChat is excluded by request. This layout borrows behaviour, not the Taobao orange palette. No data, backend, vendor, admin or Supabase changes are included.

Source/regression coverage checks the absent selection rail, full-bleed photo, visible next-item geometry, action identity, support mock, bottom utility sheet, and previously existing Home scroll restoration. Runtime CI and physical-device gesture/visual checks must be evaluated separately.

### Follow-up: correct floating Wantiss menu, compact product cards and panorama auto-advance

Founder requested the final immersive screenshot adjustments without changing the Home design, colors, or live commerce backend. The **Explore related products** visual row and all visible seller X/Y counters are removed; seller changes remain discoverable through continuous vertical swipes, not selection controls. Immersive product cards now have **9dp rounded corners** and a slim 5dp lateral gutter, while preserving the visible next-item preview. The Message control reuses Wantiss's `ThinMenuIcon('message-circle')` and Save uses an Instagram-like bookmark outline/fill instead of a star; both remain bound to the currently displayed listing. The product detail seller comparison row no longer reveals the number of demo merchants.

The overflow button is now the **existing shared `FloatingQuickMenuButton`**, pinned outside the scrolling product list, with its characteristic increasing dots (5/7/10). The quick menu uses the same `primaryQuickActions` and `secondaryQuickActions` contract as Goodies, Habita, and Arts & Lits, including `ThinMenuIcon`, rounded translucent sheet, horizontally scrolling secondary shortcuts, and Cancel. Preview-only contextual product actions are in a separate row, not substituted for Wantiss feature shortcuts. The menu stays in the existing Home preview modal presentation layer to avoid stacked native modals. Unconnected actions identify themselves as previews and do not claim writes to notifications, wallet, orders, admin or chat.

The two bundled sample images per fixture now **auto-advance every 3.6 seconds**, visually transitioning horizontally and looping. Only the visibly active product plays; opening another preview screen or a menu, backgrounding the app, or enabled Reduce Motion stops automatic cycling. A manual horizontal swipe postpones the next automated transition for eight seconds. This is an animated photo gallery, **not** a real 360-degree turntable; full-angle footage would require source imagery. Source tests cover absence of the extra row and seller counts, use of shared floating menu, rounded product visuals, bookmark/message icons, carousel timer and pause gates. iOS/Android visual verification remains separate from source/CI tests.

### Full-width immersive card correction (Taobao screenshot IMG_9014)

The reference shows each product image and its connected white price/action panel spanning **the entire device viewport width**, with **no horizontal inset**. Only the exterior item corners are gently rounded; an approximately 8dp dark separator exposes the bottom corners of the current item and the top corners of the next. The temporary 5dp lateral padding and `width - 10` media width were removed. Media, horizontal paging distance, commercial panel, and gallery auto-advance now all use full viewport width. A small 8dp outer radius and dark behind-card separator retain the visual peek of the next product. Existing Wantiss brand palette, merchant header, menu, interactions and local preview data stay untouched. No backend, deployment or other feature is affected.

### Screenshot and share-sheet refinement (Taobao frames IMG_9033–IMG_9035 and IMG_9015)

Only the shared floating three-dot trigger is floating; the merchant name, Follow, Cart and product information retain their existing screen positions. Tapping the three dots opens a **Taobao-like bottom sharing sheet** using Wantiss colors rather than Taobao orange: a horizontally scrollable share row, demo contacts and a More entry, two horizontally scrollable utility rows, and a large Cancel button. Tapping **More** opens a separate rounded deeper sheet with Copy link, Save image, Share page and SMS shortcuts and a vertical list of sample friends with Share actions. No real contacts are read or messages sent. Unsupported share actions explain that they are demonstrations, with no false success messages or backend effects.

**Image tap navigation:** tapping any immersive gallery photograph now opens the product detail screen of the **currently displayed merchant listing**. Horizontal gestures still browse product photos; vertical swipes still switch sellers/related products and preserve the prior position on Back.

**Screenshot detection:** The Expo SDK 58-compatible `expo-screen-capture@58.0.6` listener is registered only while this immersive consumer preview is active, foregrounded and uncovered. When supported iOS/Android 14+ devices report a screenshot, a product-search sheet shows available image thumbnails, a search action and sample matching-product cards from the existing catalogue, with a tab for other sellers. The native callback **does not supply screenshot pixels**, so the UI explicitly identifies its results as **suggestions based on the currently displayed product**, not computer-vision recognition. Android 13 or earlier is excluded rather than requesting broad photo-gallery access; Web does not listen. The listener unsubscribes on closure and the preview pauses photo cycling while the sheet is open. The screenshot menu state remains separate from the three-dot sharing sheet. No screenshot file is accessed, uploaded, persisted or transferred. Test on physical iOS and Android 14+ before acceptance. Expo package/lock files were changed only for this required native listener.

**Favorite:** the 25dp Instagram-style bookmark is now drawn with a 1.35pt outline in SVG, and filled only when saved. This avoids altering the shared icon system or unrelated features.

### Vertical image-and-variation selector on the left (Taobao reference IMG_9040)

The Taobao screenshot shows a horizontal variation thumbnail rail immediately beneath the hero image: a photo/gallery thumbnail, labelled item variants (such as `ZX351A` and `ZX351B`), a highlighted selection, and an `All` entry. Per the founder's direction, Wantiss places this **vertically along the LEFT edge of the product-detail hero**, not underneath it and not on the general Home/product-discovery cards.

For **45 of the 48** sample products with more than one actual option value, the rail is a compact, translucent, scrollable overlay (70dp wide) with small thumbnail photos, up to two lines of variant text, a selected accent-colored outline using Wantiss's existing magenta, the initial `Photos` item, and an `All` button which opens the **existing** `Make it yours` options sheet. The main product photograph remains **100% of the viewport width** behind the rail; no side inset or additional horizontal bar is introduced. Bottom-left gallery dots on this detail hero are replaced rather than duplicated. The remaining 3 one-option samples intentionally retain their existing gallery presentation instead of inventing variations. Scrolling the page, horizontal photo swipes, full-screen gallery, seller comparisons, checkout and Add to cart remain as previously implemented.

Tapping a variation selects the actual existing `product.options` value for the currently viewed merchant, updates the sample selection state (and thus cart/checkout choices), and switches to an available illustrative photo. Choosing the same option in the existing options sheet updates the rail's active label, too. **The current fixtures do not contain authoritative per-variant media assignments.** Some rail thumbnails therefore reuse that item's bundled sample photos; this is a visual flow demo, *not* proof of distinct SKU photographs or inventory. No new database, vendor/admin functionality, APIs, dependencies, merchant-selection controls or production rules were added.

### Taobao sticky section tabs and seller shop-information panel — 2026-12-07

Direct inspection of the existing Taobao source recording around **00:37.0 and 00:38.5** confirms two distinct product-detail states: while the hero image is in view, there is **no fixed Reviews/Details/Shop tab row**; after scrolling beyond most of the hero, a compact flat header and section tabs appear at the top. The customer-provided 00:50 screenshot shows shop identity, an explicit Follow control, seller/shop sample performance data and two shop-navigation actions in the main page beneath reviews.

**Wantiss consumer design-preview adaptation:** retain the existing Wantiss compact `PreviewHeader` and preview-strip styling. The four existing product section tabs are **not mounted at initial scroll offset**; they appear as a fixed overlay only after the hero has been scrolled beyond an approximately hero-height threshold. This avoids changing the scrollable viewport height or causing the content to jump. Scrolling back to the top hides the tabs again. Tapping a tab continues to use existing section offsets, now allowing approximately 52dp for the overlay.

The existing shop name-only row is expanded **in place and positioned immediately after product reviews**, before the long product-details section. It displays a sample seller storefront identity, persistent in-preview Follow/Following state (the same existing follow model as the immersive seller header), an average **of that seller's own demo-listing ratings**, the number of sample listings, a compact three-column information strip (item quality, delivery, service) and functioning Visit shop / All products, Delivery and Service actions. Real vendor quality/logistics/service scores, real follower counts and official shop credentials are **not invented**. Delivery and service show local preview actions, while the single numeric score is explicitly the average **sample-product** rating, not a verified real-world shop rating.

No changes to actual business/vendor/admin entities, Supabase, shopping backend, homepage cards, theme colors, or deployment. The shop uses `selectPreviewProducts({sellerId})` to avoid duplicate data and cross-merchant mixing. This work remains a design and navigation demonstration until production merchant data and accurate scoring definitions are connected.

## Scope and preview boundary

The preview contains **48 distinct sample product identities**, **96 bundled JPEG files**, **110 product-gallery image references**, and **8 live-poster configurations**. Gallery references reuse some bundled images; these counts do not mean 110 separate photographs. The imagery is illustrative, not seller-supplied inventory. Photo source records are in [sources.json](../../src/assets/home-preview/sources.json).

Product names, sellers, prices, original prices, ratings, sample picks, delivery copy, and availability labels are design fixtures. Prices use Philippine pesos to demonstrate the layout. They are **not quotes or evidence of Philippine or other market eligibility**. The live previews use still posters; no livestream, camera, playback service, or broadcast session is connected. Audio and like controls demonstrate local interface state only.

The new preview modules use in-memory state and bundled assets. They do not call commerce APIs, write to Supabase, change authentication, persist account data, or create orders/payments. The ordinary host app can still perform its existing authenticated, CMS, market, and feature reads; this package does not make the entire app an offline client.

There are no vendor, admin, source-catalog, database, migration, release-policy, tracked app/build configuration, or dependency changes in this package. Existing feature-owned pricing, permission, inventory, and checkout authority remain with those features. No separate Supabase project is required or created.

## How to view it

After pulling the verified implementation into the existing development checkout, use the project's normal dependencies and development command:

```sh
npm ci --legacy-peer-deps
npm start
```

Open the existing app through its usual Expo development flow, sign in through the normal app flow if needed, and enter Wantiss Home. The design preview is initially enabled when `__DEV__` is true. A compact **Design preview** bar appears below the home banner. **Exit preview** closes its local navigation and returns the Home feed, promotional surfaces, search behavior, and footer actions to the existing path. **Open preview** re-enters the prototype during that development session. The production build does not show the development toggle or enable the fixtures by default.

Changing accounts or the active market resets preview routes, selections, cart, favorites, search history, and feed filters. Local state is also lost when the Home preview controller is unmounted or the app reloads. Exiting and reopening preview within the same mounted session retains its sample selections; it does not save anything to the account.

### Suggested review journey

1. Browse the sample feed, switch categories and sorting, save a product, and open a story or store collection.
2. Search for a product or category, inspect matching results, and return to the search screen to check session history.
3. Open a product, swipe its gallery, inspect details, select an option and quantity, and add it to the preview cart.
4. Change a cart quantity, remove a line, or reopen a selected variant. Open **Preview checkout**, edit the delivery address, or choose **Use sample details**. Close and reopen the address sheet to check draft retention.
5. Save a valid sample address and choose **Finish preview**. The completion view explicitly confirms that no order was placed and no payment was taken.
6. Open **Showcase** for vertical product discovery and horizontal image browsing. For a product with a live preview, open the poster room, highlight another item, explicitly open its details, and return to the original context.

## Implemented consumer behavior

| Surface | Local behavior |
| --- | --- |
| Home preview | Populated sample feed; channel/category/sort controls; product, story, store, search, cart, and Showcase entry points; filters owned above remounted Home channel content. |
| Search and catalog | Suggestions from the actual sample catalog, bounded session history, combined search/category/seller filtering, price/rating sorting, saved state, and actionable empty results. |
| Product details | Bundled image gallery, product information, options, quantity selection, save, store, cart, and checkout entry points. Each product route retains its own selection when another route is opened. |
| Cart | Separate variant configurations, merging of identical selections, quantities constrained to 1–99, removal, and numeric subtotals derived from the same catalog. Reopening a cart line carries its options and quantity. |
| Checkout and address | Locally editable address with required-field and phone validation; draft retained across sheet dismissal; sample subtotal; delivery explicitly uncalculated; local **Finish preview** completion. |
| Showcase | Vertical product paging, horizontal image paging, save/details/live entry, and retained route context. |
| Live preview | Still-poster room and seller-scoped sample items. Highlighting an item changes the room selection only. Opening an item is an explicit navigation action and does not silently retarget the originating product page or its purchase action. |
| Stories | Sample General Content-style editorial with linked product navigation and return to the retained story. This does not create General Content vendor onboarding or publishing. |

The implementation retains the existing callback-based Home host. Preview navigation is a local route stack rather than a new app-wide navigation architecture. Covered scenes remain mounted to retain scroll and drafts. The active route's inner overlay gets first refusal on Android Back before a route is removed. Screen headers/footers account for safe areas, address entry accounts for the keyboard, and controls expose accessible labels. These implementation properties still require the device checks listed below.

## Source map

| Responsibility | Files |
| --- | --- |
| Existing Home integration | [mainHomeScreen.tsx](../../src/screens/Main/mainHomeScreen.tsx), [SearchBar.tsx](../../src/screens/Main/home/SearchBar.tsx), [HomeSearchInput.tsx](../../src/lib/HomeSearchInput.tsx), [BottomNav.tsx](../../src/screens/Main/home/BottomNav.tsx) |
| Feed, shared appearance, and fixture catalog | [DiscoveryPreviewFeed.tsx](../../src/screens/Main/home/discovery/DiscoveryPreviewFeed.tsx), [PreviewPrimitives.tsx](../../src/screens/Main/home/discovery/PreviewPrimitives.tsx), [previewCatalog.ts](../../src/screens/Main/home/discovery/previewCatalog.ts), [previewTypes.ts](../../src/screens/Main/home/discovery/previewTypes.ts) |
| Session state and navigation | [useHomeDesignPreview.ts](../../src/screens/Main/home/discovery/useHomeDesignPreview.ts), [previewState.ts](../../src/screens/Main/home/discovery/previewState.ts), [HomePreviewJourney.tsx](../../src/screens/Main/home/discovery/HomePreviewJourney.tsx), [PreviewNavigationContext.tsx](../../src/screens/Main/home/discovery/PreviewNavigationContext.tsx) |
| Consumer destination screens | [PreviewProductScreen.tsx](../../src/screens/Main/home/discovery/PreviewProductScreen.tsx), [PreviewBrowseScreens.tsx](../../src/screens/Main/home/discovery/PreviewBrowseScreens.tsx), [PreviewCommerceScreens.tsx](../../src/screens/Main/home/discovery/PreviewCommerceScreens.tsx), [PreviewMediaScreens.tsx](../../src/screens/Main/home/discovery/PreviewMediaScreens.tsx) |
| Source regressions and isolated visual host | [home-design-preview.test.cjs](../../tests/home-design-preview.test.cjs), [main-home-refactor.test.cjs](../../tests/main-home-refactor.test.cjs), [export-home-design-preview.cjs](../../scripts/export-home-design-preview.cjs), [home-design-preview-entry.tsx.txt](../../tests/fixtures/home-design-preview-entry.tsx.txt) |

## Verification results

These checks exercise the frontend implementation and its existing host contracts. They are not production commerce acceptance.

| Check | Verified result |
| --- | --- |
| New preview source/state regressions | **11 passed**, included within the 177 below. Covers catalog identity/media/options, filters/sorts, cart normalization, session history, dependency boundaries, per-route selection, Back priority, scope reset, filter retention, and the actual feed search callback receiving a native press event. |
| Targeted regression group | **177 tests passed; 0 failed, cancelled, skipped, or todo.** Includes the new preview suite and existing Home extraction, search, gestures, channel scroll/cache, feature shortcut/entry, and Goodies discovery/host contracts. Exact command below. |
| Repository TypeScript | **Passed:** `npx tsc --noEmit`. |
| Lint | **Passed:** configured `npm run lint`; all new preview modules, preview source tests, and the isolated exporter also passed ESLint with `--max-warnings 0`. |
| Web exports | **Passed:** isolated actual-component preview export and full existing application web export. The full export used an explicitly nonfunctional public fixture key for build verification; it did not connect a commerce service. |
| Feed browser review | **Passed at 320px and 430px widths:** 48 tiles, six Home & Living matches, category reset, all four sorts, proportional photos, single vertical Home scroll owner, reachable final rows, no horizontal document overflow or page errors. |
| Product browser review | **Passed at 320×690 and 390×844:** gallery/counter synchronization, options, quantity, section scrolling, live visit/return, poster dismissal, sheet-first Escape behavior, bounded dock and usable scroll area. The narrow dock stacks into two rows. |
| Connected commerce browser flow | **Passed at 390×844:** save, variant/quantity, live item highlight and explicit details navigation, original selection restoration, cart merge/quantity totals, cart-line reopening, address validation and draft retention, sample completion, return to Home. No page errors. |
| Search/discovery browser flow | **Passed at 430×844:** suggestions, single-result sizing, sort preservation after product return, history, zero-result recovery, favorites empty state, filter preservation across channels, vertical Showcase paging and counter synchronization, retained item on product return and resizing to 390px. No page errors. |
| Full signed-in Home and real feature handoffs | **Not exercised in this package's browser fixture.** Existing source contracts passed; historical acceptance remains separate. |
| iOS/Android physical device verification | **Not run.** Native gesture arbitration, hardware Back, keyboard, safe areas, reduced motion, and visual acceptance remain open. |
| Remote CI | Local results above do not claim remote workflow acceptance. The delivery message identifies the committed revision and observed CI status. |
| Deployment / backend mutations | **None.** |

### Reproducible source checks

```sh
node --test tests/home-design-preview.test.cjs tests/main-home-refactor.test.cjs tests/home-search-input.test.cjs tests/home-gestures.test.cjs tests/home-channel-scroll.test.cjs tests/home-channel-cache.test.cjs tests/home-feature-shortcuts.test.cjs tests/home-feature-entry-hook.test.cjs tests/home-goodies-discovery-hook.test.cjs tests/home-goodies-discovery.test.cjs tests/goodies-entry-intent.test.cjs tests/goodies-host-menu.test.cjs
npx tsc --noEmit
npm run lint
npx eslint src/screens/Main/home/discovery tests/home-design-preview.test.cjs scripts/export-home-design-preview.cjs --max-warnings 0
node scripts/export-home-design-preview.cjs
```

Rendered review caught and corrected intrinsic bundled-image sizing on web, an inner modal safe-area provider that collapsed the product scroll area, a native press event reaching the search-query draft, zero-width single-result catalog tiles caused by the web flex shorthand, and Showcase counters relying on momentum callbacks not produced by browser wheel scrolling. Browser accessibility state aliases now accompany the native properties, including hiding covered scenes and exposing checked/pressed/modal state. These corrections preserve the visual theme.

The isolated export uses the actual preview components inside a disposable visual host. It substitutes a simplified footer and does not exercise the normal authentication, market selection, feature shortcuts, or backend handoffs. External category artwork was blocked in the isolated check environment. Consequently, isolated screenshots or passing local flows **cannot establish full Home pixel fidelity**, successful real feature entry, regional eligibility, or production commerce behavior. The production app entry and tracked configuration are not replaced by this test host.

The exporter can be invoked from the repository with `node scripts/export-home-design-preview.cjs`; it writes a disposable web export to the system temporary directory unless an output path is supplied. This is a local review aid, not a deployment command. The fixture's mode toggle does not reproduce the real feed fallback; verify **Exit preview** in the actual Home app.

## Remaining work and next checkpoint

Review the full Home in the existing development app and on physical devices. Confirm palette, typography, carousel, banner, and footer behavior against the current Wantiss design; confirm keyboard handling, nested gallery and Showcase touch arbitration, hardware Back, screen readers, and device safe areas. New preview copy is currently English; wiring it into the existing localization system is a later acceptance task. The existing localized Home chrome remains intact.

The 96 illustrative JPEGs total **9,337,969 bytes** (about 9.34 MB). They are local prototype assets and contribute to the bundle while referenced. A production release should replace/remove them and use the existing approved media delivery contracts. Preview product grids are intentionally bounded to this 48-item fixture; production-scale feed virtualization/pagination and real image performance are not established by these checks.

After the founder reviews this consumer prototype, connect approved production contracts through the existing source-owned systems in separately scoped work. Vendor/admin workflows, General Content onboarding and publishing, featured eligibility and regional distribution, authoritative pricing/stock/checkout, and actual live sessions remain outside this package. Sample content must not be promoted into public listings or used to satisfy those acceptance gates.
