# Wantiss × Taobao — Product detail continuation and remaining parity gaps

Date: 2026-12-07
Scope: **consumer UI preview only**, `tiss_tiss_beta`. No backend, vendor, admin, production purchasing or deployment changes.

## Evidence and product decisions

- **Original Taobao video 00:36–00:52 (frames approximately F1080–F1560):** product hero and a header which becomes compact upon scrolling, review and seller information, seller recommendations and a dense product grid. The screen recording is 148 seconds, 30fps. Preserve the section order rather than imitating Taobao's orange color.
- **User screenshots IMG_9042 and IMG_9043:** scrolled three-column shop recommendations, tab strip and a separate, later garment-specific size assistant. Tabs shown in the screenshot translate to Product, Reviews, Size, Details and Recommendations.
- **User screenshot IMG_9044:** a clothing fit preference continuum, a height/weight size-reference table, a second size table, and controls to show try-on results and a complete size chart. These screenshots are additional evidence, not frames we are claiming are in the original 148-second recording.

## What is now implemented in the Wantiss design preview

1. **Product detail sticky tabs:** initially hidden, then appear only after most of the hero photo has scrolled offscreen. Four ordinary sections (Product, Reviews, Details, Picks); clothing with suitable alphabetical garment sizes receives a fifth Size tab. The section rail is overlaid so visibility changes do not resize the feed or cause a scroll-position jump. Selection tracks page scroll; tapping a tab scrolls to the matching section.
2. **Store information:** previously added shop identity, sample average item rating, Follow, delivery/service actions and Shop/All products links. These are sourced from that seller's six bundled demo listings, not cross-seller data.
3. **Shop recommendations directly below the shop information:** a dense 3-column image/title/price/sold-label grid, with horizontally scrollable Shop picks / Popular / Top rated / All items controls. Changing tabs changes sorting without navigating, and tapping a tile opens the **same merchant's** listed product. A shop-arrow opens the existing seller catalogue. All data is from the existing seller-filtered local fixture.
4. **Garment-only Size assistant, before long Details:** when a clothing listing has an actual Size option, display the demo profile (168 cm / 79 kg clearly labeled **Demo**), editable local height/weight inputs, fitted-to-oversized preference controls, an example suggestion that can select a valid current-listing option, an example height/weight grid, an expandable labeled size table, and a product-photo example. Size selections update the same `PreviewSelection.options` state used by the existing variant rail and cart/checkout preview.
5. **Bottom recommendations:** the pre-existing sample products are reached by the Picks section. They remain a general discovery surface and are not mislabeled as the current seller's shop stock.

## Evidence limits and deliberately unimplemented production behavior

- **No true merchant SKU sizing data exists** for these demo fixtures. The visible numeric height/weight references and suggestion are labelled illustrative, NOT recommended personal fit or actual body/garment measurements. They do not persist, leave the device or enter commerce services. Size helper is suppressed on non-garments, shoes with EU size numbers, one-size hats, tech and home goods.
- **Real virtual try-on is not implemented.** Photo example merely shows the bundled product image and states the limitation. No camera, computer-vision model, AR renderer, body-analysis service or media upload.
- **Shop recommendation algorithms and actual campaign/group-buy labels are not evidenced** in Wantiss backend. Sorts operate only on local sample order, sample sold labels and sample ratings. No fictitious group discounts, inventory, vendor scores or shipping metrics.
- Further Taobao behaviors in the recorded video remain separate production requirements, not silently delivered by a visual prototype: review filtering and seller-review scope, official shop-performance scoring definitions, true product service policies, SKU stock and price changes, group-price eligibility, payment/order state, account navigation, and regional restrictions. They require verified existing ecosystem integrations before any implementation.

## Regression/acceptance checklist

- Hero, carousel, left variation rail, floating three-dot, Save/Message, cart, Buy and backend remain unchanged.
- 5 tabs on supported garments; 4 on other products. No always-visible tab bar at scroll offset 0.
- Shop recommendations: three columns at a 375dp viewport, 6 or fewer own-seller fixtures only, all sort tabs interactive; each tile opens its own correct ID.
- Size edit, fit preference, suggestion, matrix cell, full table and photo example respond correctly; all size choices update the matching `product.options` value.
- Overflow/long titles, accessibility labels, back navigation, image paging, scrolling and iOS/Android device acceptance still need on-device validation.
