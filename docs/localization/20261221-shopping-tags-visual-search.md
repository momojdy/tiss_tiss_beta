# Shopping label localization and visual-search integration — 21 December 2026

## Authorized scope

The Consumer home/search camera entry and General shopping label surfaces (including the shared tile, home/shop arrivals, storefront tags, Following badges, cart availability/savings and shopper alert labels). Preserve merchant names, product/SKU identity, pricing, stock, checkout, scope and publication gates. The camera experience is a distinct Wantiss soft-pink interface, not a reproduction of the reference application.

## Changes

- Use the account's reactive five-language preference (English, French, Haitian Creole, Spanish, Simplified Chinese) for the previously hard-coded JUST IN, SHOWCASE, NEW, SHOP, arrivals calendar/counters, live/new Following tags, cart savings and unavailable tags and selected shopper alerts/availability labels. Localize arrivals dates and engagement labels. Keep original catalogue and merchant content unchanged. Existing content is not machine-translated by the client.
- Verify published Goodies category `groceries` is named Lokalité in all five languages; preserve the published name for a legacy cached Localities label and the missing-copy fallback without changing the canonical category ID or CMS record.
- The native home camera icon opens a 100px-bottom-aligned themed capture view with real camera/gallery actions; the entry/results gallery and web preserve immediate system picker behavior. A selected photo shows a search-in-progress preview, then real market-authorized visual candidates. Show localized empty, permission, offline, index-pending and retry states. Text/category refinements apply only to returned visual candidates. Sort by original match order, actual delivered units, or real minor-unit price within each currency. Use existing signed product-cover batching, product detail and shop navigation. Keep photo, filters, result list and scroll position in memory on return; no new persistence of image results or upload of other history.
- Reuse the existing authenticated visual search Edge Function and existing product cards RPC; add a bounded client timeout. The existing service compares image fingerprints/color similarity, not semantic AI outfit generation or guaranteed identical merchandise. No separate voice engine; platform text-entry dictation remains available. No fake recommendation labels or unsupported controls. No payment, RLS, schema or deployment changes.

## Backend readback

Production project Wantiss: the visual-search Edge Function is present. `wantiss_general_visual_query` and `wantiss_general_visual_upload_permit` reject execution by anonymous and authenticated database roles; `wantiss_general_product_cards` permits authenticated execution only. At the time of readback, 3,804 of 3,807 ready catalogue-associated photos had current fingerprints. The remaining three may be in indexing; the client represents index-pending explicitly rather than inventing matches. The published Goodies category groceries in version 10 already has the requested Lokalité label across all five locales, so no production CMS write was necessary.

## Verification and remaining release checks

- Run `node --test tests/home-search-entry.test.cjs tests/home-visual-search-localization.test.cjs` (focused Node tests use TypeScript transpilation and mocked platform dependencies; not an on-device simulator).
- The 13 changed source modules passed TypeScript syntax/isolated transpilation checks using the available TypeScript 5.9 compiler. The application requires SDK 58 and TypeScript 6; full repository lint and typecheck could not run because the complete checkout and installed Expo/React Native/ESLint dependencies were unavailable. A partial tsc run reports missing module/type declarations. Do not treat that as a production build pass.
- Native iOS/Android and web interaction, screenshot and authenticated end-to-end visual matching with real selection have not been verified. Check the 100px headers, translated long labels, camera permission refusal, cancel, query refinement, price/sales sorting, photo history and back navigation on device before shipping.
- Scope is an identified shopping-tag audit, not a claim that all consumer, vendor or administrative screens and backend CMS/product content are now fully translated. Human linguistic review remains outstanding. Existing unrelated locked-surface baselines were not reset.

### Follow-up CI correction

The initial GitHub SDK 58 typecheck identified a retired StyleSheet helper; the scrim now has explicit absolute positioning. The existing source guard receives an exact verified reversible patch manifest (each changed file restores its previous Git blob byte for byte). Existing search pagination, category drag and Goodies loading-gate assertions now verify the actual unchanged implementations. All 22 focused tests passed again; full CI and device checks are still required.

### Direct camera correction

The interim camera/gallery landing screen was rejected. Native Home now mounts the full-bleed CameraView immediately, requests permissions, exposes camera shutter and gallery upload in the same view, and automatically submits a single selected photo to the existing backend. The full photo is displayed while scanning; results render only once processing settles. Results use one 100px compact thumbnail/query/close header, categories/sorting and actual market product cards, with no separate title. The exact pre-correction source is restorable byte-for-byte. Tests cover direct entry, readiness, selection, cancel, and results stages. Web keeps the system library entry. The app's camera-permission purpose string now accurately includes visual shopping. Browser evidence uses the actual components with fixture data; native-device verification is separately required.

### Screenshot inspection follow-up

The first actual React Native Web fixture screenshots were inspected. Camera entry was direct; the scanner's contained square image left black bars and the generic browse results were tall. Corrected to a full-bleed scanning preview and a visual-specific two-column square-image grid with real scoped signed covers, returned product titles, actual prices, genuine engagement and real shop actions. Price is one control cycling between ascending and descending. Corrected visual fixture images to match fixture product categories. Removed the obsolete SDK 58 StatusBar backgroundColor prop found by CI. Expo Cloud reported a 500/500 request limit before a native build/session was started; browser renders are evidence of actual component layout with virtual camera and fixture products, not native production results.
