# Wantiss app (Expo + React Native)

Wantiss is the host app for buyer, vendor and service experiences, including the Stayz guest flow.

## Run locally

```sh
npm install
npx expo start
```

Use the Expo QR code with Expo Go or run a platform-specific development build. For a web preview, use `npx expo start --web`.

## App entry points

- `index.ts` registers `App.tsx` with Expo.
- `App.tsx` routes between the app's main screens and feature flows.
- `src/screens/Main`, `src/screens/Wallet`, `src/screens/Frenzies`, `src/screens/Flyz`, `src/screens/Goodies`, `src/screens/Konsoliss` and `src/screens/Stayz` organize screens by feature.
- `src/features/stayz/StayzGuestScreen.tsx` embeds the Stayz experience in the host app.
- `src/components` contains shared UI components; `src/lib` contains shared services such as the Supabase client.
- `src/assets` contains app artwork and feature assets.

## Goodies

The [Goodies operating guide](src/features/Goodies/README.md) explains customer/vendor/courier/admin workflows, pricing and commissions, Wallet/Card/Cash, Group Orders, Help Pay, the 5,000 HTG cash-sales cap, earnings holds, payouts, CMS ownership, deferred work and outstanding release acceptance. The [22 November audit](docs/goodies/operating-guide-audit-20261122/README.md) records the source/live-backend evidence and its verification limits. Goodies is part of the existing Wantiss app and backend; documenting or enabling backend capabilities does not release the super-app.

## Shared feature Quick Menu (three dots)

The floating three-dot button opens the Wantiss feature Quick Menu: a transparent slide-up modal with a dismissible backdrop, drag-handle appearance, five equal-width primary tiles, a horizontally scrolling secondary row, and Cancel. Use the feature's own light/dark palette; preserve the same layout, order, thin-stroke icons, accessible labels and Wantiss Home logo across features. Do not confuse Wantiss Home (exits to the host homepage) with the feature's own bottom-nav Home.

| Row | Ordered actions |
| --- | --- |
| Primary | Home, Messages, Notifications, Wallet, Saved |
| Secondary | My Orders, Recent Activity, Help Center, Feedback, Business Space, Dark Mode |

### Floating trigger — mandatory for every feature

- The Quick Menu trigger is a fixed viewport overlay, outside the scroll content and not a header-row icon. Keep it accessible on every page belonging to the current feature (including detail sheets, with the trigger rendered in the active modal/route layer). Do not display it over unrelated host destinations, or stack another trigger above its own open menu. Use the feature's own palette and a safe-area-aware placement.
- The reference trigger in Goodies and Konsoliss uses a 49 × 42 dp rounded pill, three left-to-right circles of **5, 7 and 10 dp** diameter with a 3 dp gap. Do not replace these with three equally sized dots or a generic ellipsis. New implementations should reuse [FloatingQuickMenuButton](src/shared/quickMenu/FloatingQuickMenuButton.tsx).
- If a feature uses a native modal for its detail pages, render the trigger in the visible modal layer. Present the menu above that page in the same layer (avoid competing native modal presentations), and return to the same detail when dismissed or toggling its theme. Verify that the floating trigger stays fixed while scrolling. For native payment/security surfaces, follow the host's security and modal rules.

### Reuse and route contract

- [menuContract.ts](src/shared/quickMenu/menuContract.ts) defines canonical action keys, order, labels and icons for new menus. Existing menus retain their feature implementations; they do not yet all import the new contract.
- Reuse [ThinMenuIcon](src/shared/quickMenu/ThinMenuIcon.tsx) and [useUnreadSummary](src/shared/inbox/useUnreadSummary.ts). The host already subscribes to the latter; pass the snapshot into new menus where practical. Show actual per-customer counts, capped visually at 99+, using aggregate feature badge colors. Show loading and retry for unavailable data; never substitute demo counts. The hook reads authenticated Supabase notifications, conversations and messages, refreshes via realtime, foreground and periodic updates, and resets on auth change.
- Close the menu before navigation. Home goes to Wantiss Home; messages/notifications open host screens with the originating feature as their inbox return route; wallet and recent activity set the originating feature as their return route. Business Space uses the existing account-mode check and registration flow. Help/feedback use an appropriate implemented support route; the general Wantiss help form writes settings_support_requests only after user submission.
- Saved and My Orders must point to appropriate feature or supported shared screens, not invent cross-feature records. Dark Mode toggles and persists the current feature preference, not another feature's theme. Use [useFeatureTheme](src/shared/quickMenu/useFeatureTheme.ts) where applicable or the feature's existing persistent theme store.
- Honor Android back, backdrop/Cancel, safe-area insets, reduced motion, narrow screen widths and accessibility. When integrating CMS, keep all menu labels, close/retry text and supported logo asset editable through the feature's content layer; keep stable action IDs and route logic in code, not editable copy.
- Test every tile, return navigation, dark/light persistence, unread loading/empty/error/retry, badge cap, signed-out transitions, narrow layouts and horizontal scrolling. Never mark production acceptance without device and authenticated backend verification.

### Existing implementations

| Feature | Implementation | Current routing notes |
| --- | --- | --- |
| Goodies | [GoodiesQuickMenu](src/features/Goodies/GoodiesQuickMenu.tsx) | Host actions via callback; feature orders/help/feedback and shared Saved where callback exists. |
| Gatherz | [GatherzQuickMenu](src/features/gatherz/GatherzQuickMenu.tsx) | Host callbacks plus local favorites/orders/help/feedback; some fallback alerts. |
| Konsoliss | [KonsolissQuickMenu](src/screens/Konsoliss/KonsolissQuickMenu.tsx) and [view](src/screens/Konsoliss/KonsolissQuickMenuView.tsx) | CMS copy, shared Saved, activity for orders, and existing Goodies support handoff. |
| Arts & Lits | [ArtsLitsQuickMenu](src/screens/ArtsLits/ArtsLitsQuickMenu.tsx) | Host inbox/wallet/activity/business/support; Saved is local preview, My Orders explicitly unavailable until connected, theme uses existing local preferences. |

Arts & Lits' header retains Back, branding and Search only; Notifications, Saved and Dark Mode are available through the floating Quick Menu. The trigger is mounted on the homepage and in every existing Arts & Lits detail sheet, using the same shared 5/7/10 dp dots. Arts & Lits specifically uses top-right header alignment (while remaining viewport-fixed), with a reserved 49 dp header slot so Search never overlaps. On dark mode the pill uses the approved #F0E9DD cream and dark paper dots. The feature's theme switch uses a three-second top-left liquid reveal. The original homepage/detail stays interactive while a matching destination-theme scene is clipped by the same smooth waterline, changing covered text, icons and cards in place. Native MaskedView (included in Expo Go) and web CSS clipping preserve ordinary layout. Native spill paths and passive content transforms run on the UI thread; the transition requires no screenshot or decoder and respects reduced motion. Custom native builds need rebuilding after adding the clipping module. Other features retain their existing positions and transitions. The approved homepage/dock artwork is unchanged. Arts & Lits menu CMS/translation wiring and feature-specific order/saved backend are outstanding; the menu uses canonical English defaults. Existing feature-specific return paths, copy and CMS completeness are not certified by this documentation.

## Supabase

Configure the environment values expected by `src/lib/supabase.ts`. The root `stayz_guest.sql` file defines the Stayz guest database objects; review and apply it in the intended Supabase project before using the related backend features.

## Maintenance

Legacy standalone Stayz screens and helpers at the repository root were removed because the active Stayz implementation now lives under `src/screens/Stayz` and is entered through `src/features/stayz/StayzGuestScreen.tsx`. Keep the host app's root entry files, shared services, database scripts, and active feature code intact.

## Services

The [Services operating specification](src/screens/Services/README.md) records the V6 design, founder corrections, preview boundaries, historical commercial rules and remaining production gates. Development-only, not released.

## Main general app — homepage production-readiness programme

**Last updated:** 2026-12-05. **Current scope:** Phase 0 foundation addressed; Phase 1.1–1.9 and Phase 2.1–2.8 implemented (native/live acceptance outstanding). Phase 3.1 implemented; scoped automated acceptance passed. **Current package:** 6.1 Goodies discovery integration implemented, scoped verification passed, controlled vertical-slice/production acceptance OPEN; 3.2 remains BLOCKED. **Current status:** Phase 5 all 17 engineering packages addressed; 5.1 contract implemented, 5.2 audited, 5.3 designed, 5.4–5.17 installed and scoped backend verified (all providers disabled; no approved release policies). Production operational, native and release acceptance outstanding. **Next action:** finish 6.1 controlled vertical-slice acceptance; 3.2 remains blocked until verified source integration and search prerequisites. The main Wantiss homepage is under development; this is not a release certification or permission to deploy the super-app.

### Objective and permanent working rules

Make the main homepage a fully functional cross-feature discovery surface and feature launcher, using the founder's Taobao reference for compact persistent channels/search, expandable shortcuts, authentic promotions, mixed-content waterfall listings, continuous pagination, short pull-to-refresh and extended pull-down channel access. Preserve the existing Wantiss visual identity, artwork and animations unless a functional change is necessary and documented. Work on **main only** in this repository and [tiss-admin](https://github.com/momojdy/tiss-admin). Use the existing Wantiss Supabase project only, not a separate test project. Maintain Expo SDK 58 compatibility. No real payments, demo listings, invented discounts, fabricated ratings or inert production buttons. Reuse each feature's authoritative pricing, inventory, eligibility, checkout and permission rules; never move financial authority into the homepage CMS. Keep unavailable/unreleased integrations gated. Do not deploy the full app until separately authorized.

Complete small packages, even one button at a time: audit -> business rules -> backend/security -> existing UI wiring -> admin controls if applicable -> tests -> evidence and status. Stop after each package for the founder's direction. **Update this README after every package**, preserving unrelated documentation and earlier progress. Record date, package ID, changed files/commits, migrations and deployment status, actual tests and limitations, remaining work, and exact next package. Never describe untested code as complete. Keep detailed supporting docs under `docs/homepage/` as the work grows; link them here. No secrets, customer records, production credentials or sensitive security exploit details in public repository documentation.

### Current progress register

| Package | Status | Evidence / remaining |
| --- | --- | --- |
| 0.1 Consumer homepage audit | Audited (static source) | Active route and component responsibilities inspected; no device run. |
| 0.2 Tiss Admin Home editor audit | Audited (static source) | Actual editor, preview, shared CMS schema and save/publish path inspected; no staff-session publication test. |
| 0.3 Existing Supabase foundation audit | Audited (read-only live metadata and aggregate queries) | CMS tables, policies, grants, relevant functions, endpoints, migration inventory and candidate data sources inspected; no write, role impersonation or end-to-end test. |
| 0.4 Reusable components and APIs | Audited (source + live metadata) | [Detailed reuse register](docs/homepage/PHASE_0_4_REUSE_AUDIT.md); no runtime acceptance. |
| 0.5 Navigation inventory | Audited (source + host handoffs) | [55 control IDs and 24 gesture/lifecycle checks](docs/homepage/PHASE_0_5_NAVIGATION_INVENTORY.md); runtime acceptance pending. |
| 0.6 Shared data architecture | Specified (documentation only) | [Architecture, contracts and acceptance matrix](docs/homepage/PHASE_0_6_SHARED_DATA_ARCHITECTURE.md); implementation and business policy approvals pending. |
| 0.7 Feature release controls | Specified (documentation only) | [Central release and availability architecture](docs/homepage/PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md); implementation, security remediation and release approvals pending. |
| 0.8 Component architecture | Refactored; source/CI verified, native visual acceptance pending | [Component structure and regression evidence](docs/homepage/PHASE_0_8_COMPONENT_REFACTOR.md); no new functionality or deployment. |

Audit baseline: consumer [58e162a](https://github.com/momojdy/tiss_tiss_beta/commit/58e162a9c7ad8e73a875a62ffde22cea06bc59fc), admin [f5054e8](https://github.com/momojdy/tiss-admin/commit/f5054e83de440375fa9ee7d0552d5c8d33db4aa4). Recheck HEAD and schema for subsequent packages.

### Phase 0.1 — Consumer findings

- [App.tsx](App.tsx) loads [mainHomeScreen.tsx](src/screens/Main/mainHomeScreen.tsx), not the similarly named older `mainMainHomePage.tsx`. Do not modify the wrong screen. Main homepage is a compressed single-file implementation. Package manifest declares Expo ~58.0.20 and React Native 0.88.1; installed versions/build not tested.
- Location and Categories controls are not wired; six tabs only change selected appearance. Search input and animated slogans exist, but search submission, scanner and camera have no actions.
- Preserve MainDragCarousel's horizontal drag, five-column compact row / three-row expanded state, indicator, and vertical scroll lock. Fourteen of twenty shortcuts have callback branches; Services, Habita, Rideza and Bidz are development-only at host level. Globiz, Streamz, Top Up, Deals, Lutz and More have no homepage route. Review official naming (Stayz, Dealz, Topup) without changing stable IDs prematurely.
- Featured Picks and Flash Deals use colored placeholders and console-only taps. The voucher, three promo cards and announcement are not actionable. Floating promo has a dismissal action and eight-hour suppression, but no claim action or authoritative offer linkage.
- Product area is six static rectangles, not a real feed. No virtualized masonry, pagination, listing navigation, recommendation refresh, extended pull-down or personalized channels. Fixed dimensions and absolute nav positioning need safe-area/responsive and device tests.
- Home logo is not pressable; Showcase and Cart have no handlers; Messages and Me are connected to host routes. Existing realtime unread badges are implemented separately from [useUnreadSummary](src/shared/inbox/useUnreadSummary.ts); assess reuse rather than creating another unread service.
- [useHomeContent](src/lib/useHomeContent.ts) fetches English CMS on mount only; caches copy, not image map, and silently falls back. [wantissHomeContent](src/lib/wantissHomeContent.ts) is a string/asset-key contract, not a business catalogue. Built-in promotional claims must not be treated as real discounts.

### Phase 0.2 — Admin findings

- Existing path: Content -> Main -> Home page, handled by [CustomerPageEditorScreen](https://github.com/momojdy/tiss-admin/blob/main/src/features/admin/screens/content/CustomerPageEditorScreen.tsx) and [HomePageEditor](https://github.com/momojdy/tiss-admin/blob/main/src/features/admin/screens/content/HomePageEditor.tsx). Reuse actual editor, not generic fallback preview.
- Manual editor, clickable phone preview and animated category carousel exist; preview is a separate 390-point implementation that must stay in sync with the consumer. Consumer/admin `wantissHomeContent.ts` blobs matched exactly at audit time.
- English-only draft load/save, separate private image upload/publication, page draft publication and public-content readback already exist; edit/publish controls are permission-gated. No authenticated publish was attempted.
- Gaps: structured listing/offer references, real campaign eligibility/scheduling, channel ordering/release settings, discovery feed management, and home-specific rollback/validation. Existing image chooser has no reuse-from-library control in this editor; upload path needs device compatibility checks and shared asset helper reuse. Confirm referenced assets and content contracts on server, not merely via UI gating. Preserve financial settings and other CMS editors.

### Phase 0.3 — Backend findings

- Existing Wantiss project inspected read-only. Shared CMS content/assets tables and private asset storage exist, with versioned draft/published/archived lifecycle, staff permissions and publication audit logging. Existing CMS save/publish functions serialize changes per key/locale; Goodies financial policy preservation is already implemented in shared CMS logic.
- Both `wantiss-public-content` (v8 at audit) and `wantiss-cms-public` (v7) were active. Consumer and admin homepage clients use the former. Its inspected deployed source serves published content and stable public asset proxy URLs; update outdated signed-URL comments when appropriate. The legacy GET endpoint is not the same transport. Do not redeploy either during audit.
- No `wantiss.home` content version or home-prefixed asset was found at audit time. A successful CMS fetch therefore uses built-in Home defaults; no valid homepage publication is established. Existing published Goodies content is separate. Do not publish default fake offers to solve this.
- Candidate sources exist: generic products, Goodies products, Stayz listings, favorites, follows, user addresses, messages, notifications and business_features. They are not yet a universal discovery contract. Generic favorites reference product IDs; follows are user-to-user; business_features represents business activation, not global consumer release. Reuse only after checking semantics/authorization. Candidate listing counts alone do not prove availability or production eligibility.
- No dedicated universal homepage discovery index, recommendation or market API was identified in the inspected public schema and function inventory. Audit full feature contracts in 0.4–0.7/5 before deciding schema. Review server-side Home payload/asset-reference validation, public data exposure, permission boundaries and role-specific negative tests in their packages. Migration inventory reviewed (467 applied entries returned); full repository/live migration reconciliation and comprehensive database security certification remain outstanding.
- No database writes, migrations, assets, customer transactions, Edge Function deployments or test project operations were performed.

### Remaining roadmap

| Phase | Scope |
| --- | --- |
| 0 | Foundation (0.1–0.8 completed with verification limits) |
| 1 | Location/market selector and persistence |
| 2 | Channel navigation, state and caching |
| 3 | Universal search, scanner, camera and visual search |
| 4 | Every feature shortcut, gestures and availability |
| 5 | Shared discovery backend, eligibility, secure pagination |
| 6 | Feature-by-feature listing adapters (Goodies first) |
| 7 | Real variable-height waterfall listing cards |
| 8 | Virtualization, infinite loading and media performance |
| 9 | Refresh and extended pull-down |
| 10 | Featured Picks |
| 11 | Flash Deals |
| 12 | Campaign banner and real voucher actions |
| 13 | Individual channels (Favs, For you, Flash, Locals, New Arrivals, Live, Categories) |
| 14 | Personalization, ranking, feedback and privacy |
| 15 | Hidden channel center and persisted shortcut customization |
| 16 | Floating promotional strip |
| 17 | Bottom navigation, shared cart routing and unread indicators |
| 18 | Tiss Admin completeness, publication, analytics and rollback |
| 19 | Full production-readiness and regression audit |

Unresolved business decisions include shopping market versus physical location and delivery address; feature release rules; discovery eligibility/ranking; cross-feature cart separation and checkout ownership; campaign/voucher funding and eligibility; live streaming and visual search infrastructure. Resolve these at their designated packages, not by guessing. The founder's full numbered master plan remains the governing handover; this README is the living progress register.

**2026-12-04 checkpoint:** completed the requested read-only audit pass 0.1–0.3, with stated verification limits. Only this documentation is authorized to change. No functional code, UI, admin, database or deployment changes. Next: 0.4 only after founder instruction.

### 2026-12-05 — Phase 0.4 checkpoint: reusable components and APIs

Completed source and live metadata audit. See the [detailed reuse register and feature eligibility matrix](docs/homepage/PHASE_0_4_REUSE_AUDIT.md), added in [3dea5ab](https://github.com/momojdy/tiss_tiss_beta/commit/3dea5ab3617b31eb9fc8d3e0b38a66bac4f222e5).

- Reuse existing identity, account settings (language/region/currency/privacy), addresses, QR identity, shared unread hook, host inbox, CMS assets, request generation guards and cursor patterns. Adapt them where scope differs; preserve UI and original feature checkout authority.
- Goodies is the first discovery adapter candidate; Stayz has a live listing API, Konsoliss and Frenzies have scoped live backend contracts. Several other features are local/demo/unconnected or DEV-only. Never surface fixture records as real offers.
- **Confirmed schema drift:** repository migration `20261108000100_universal_activity.sql` is absent from the live migration ledger and `public.wantiss_activity` does not exist. Record as outstanding; do not use the current activity recorder as homepage telemetry or apply migration during this audit.
- No general listing search, personalized discovery, product barcode/visual lookup, universal cart, campaign claims or global release/market contract was established. Reuse source-domain eligibility and validate all new contracts during their designated packages. Respect existing personalization/privacy preferences.
- Only documentation changed; no application/UI/admin code changes, database writes, migrations, deployments, test project usage or financial transactions. Source/metadata checks passed; runtime, role-based negative tests and full migration reconciliation remain outstanding.

**Next work package: 0.5 — navigation inventory**, only on founder instruction. Stop here.

### 2026-12-05 — Phase 0.5 checkpoint: homepage navigation inventory

Completed the active Home and direct host handoff source audit. [Detailed navigation inventory](docs/homepage/PHASE_0_5_NAVIGATION_INVENTORY.md) added in [2ae580d](https://github.com/momojdy/tiss_tiss_beta/commit/2ae580db3407e3e0506d60e6defbea3d69e78735): 55 control/action/placeholder identifiers and 24 gesture/lifecycle checks, current vs proposed destinations, root exits, permission/eligibility boundaries and acceptance scenarios.

- 20 feature shortcuts: 10 release-build callbacks (not production certification), 4 DEV-only guarded routes with silent release-build tiles, 6 missing dispatches. Some connected features still use preview/local/unconnected data. No new release decisions in this audit.
- Header channel selection is local; market/category/search/scan/camera actions absent. Teasers are console-only; campaign targets and claim absent. All six feed rectangles lack real listing targets. Home/Showcase/Cart dock actions absent; Messages and Me root routes connected.
- **Host blockers:** global Frenzies demo challenge overlay may cover Home and is not a verified challenge; nested Frenzies overlay can duplicate it. Embedded MessageHub notification fallback discards target/IDs because host does not pass its navigation callback. Home remount loses scroll/channel/query/expansion; Me dock has inert actions and a fixed badge; several nested return contexts require repair. Record for later packages, not changed here.
- Preserve existing shortcut gestures and branding. Transitional hitboxes, OS interruption, overlay conflicts, safe areas, accessibility and hardware/gesture back require device tests. No functional/UI/admin/database changes or deploy. Source audit only, no runtime tests. Prior 0.4 migration gap remains open.

**Next work package: 0.6 — shared data architecture**, only after founder instruction. Stop here.

### 2026-12-05 — Phase 0.6 checkpoint: shared homepage data architecture

Completed the [shared homepage architecture specification](docs/homepage/PHASE_0_6_SHARED_DATA_ARCHITECTURE.md) in [a2823c6](https://github.com/momojdy/tiss_tiss_beta/commit/a2823c6dfafedb9c20bedb08377d7648a05bbc02). Twelve architectural decisions, versioned logical wire contracts, 20 feature adapters, server eligibility, derived discovery index, bounded stable pagination, account/market/locale context, privacy-aware ranking, typed navigation with source restoration, caching, authoritative price/offer handling, existing CMS integration, permission boundaries, dependencies and acceptance matrix.

- Home remains discovery/navigation; original features own all commercial/financial truth. Goodies first; bounded source query can implement the common interface before the derived index. Candidate index never authorizes access; verify eligibility on each online read and destination/checkout. No demo listings or fake discounts.
- Reuse existing account settings, CMS, unread and request guards. Separate market from physical location/delivery/account region. Preserve existing interface/animations. Independent resources and session-owned browsing snapshots prevent cross-account leakage and state loss; explicit typed actions, no arbitrary CMS routes or automatic payments/claims.
- Rechecked both main heads, identical Home CMS schemas, source catalog contracts and selected live metadata. No Home CMS records and missing wantiss_activity persist; Goodies product has no per-product currency column, so verify authoritative currency before adapter. No migration applied.
- Release registry/status decisions reserved for 0.7. Business choices (markets/currency precedence, exact Favs/ranking/consent, voucher funding, cart and provider contracts) remain open in designated phases. Logical names and pilot page/cache targets are proposals, not deployed schemas or approved policies.
- Only Markdown documentation changed. No functional/UI/admin/database changes, migrations, new dependencies, device tests, payments or deployment. Architecture specified, not runtime certified.

**Next work package: 0.7 — feature release controls**, only after founder instruction. Stop here.

### 2026-12-05 — Phase 0.7 checkpoint: centralized feature release and availability

Completed the [release architecture specification](docs/homepage/PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md), added in [1c297cf](https://github.com/momojdy/tiss_tiss_beta/commit/1c297cf7b664a93286e9fd3971fd64d6d67e9a19). Eight decisions, six lifecycle states plus independent operational overlay, 20 canonical commercial feature IDs, host utilities, capability/market/audience gates, merchant/courier boundaries, typed entry/deep-link checks, staff release approval and 17 acceptance scenarios.

- Rechecked actual consumer/admin main sources and live metadata. Existing business_features is per merchant; one active Goodies row does not mean public launch. The deployed activation RPC does not consult a central feature allowlist or release/market policy. Business Space controls treat record presence as active even when status could be paused/restricted. Review broad business_features grants and admission paths before enforcement; no destructive probes or changes.
- New centralized authority must gate discovery, navigation, merchant activation/publication and protected source actions, not merely hide tiles. Preserve existing authorized order/delivery/history/refund/support obligations under source safety rules when new activity is paused. No automatic feature enablement, no CMS price/release override, no DEV server bypass.
- Goodies first release candidate; all actual releases/markets/cohorts and cutover require explicit founder approval and current evidence. Proposed states/permission names/visibility behavior are design decisions, not live policy; no feature switched on/off. Keep existing UI and settings gates.
- Only Markdown documentation changed. No consumer/admin functional changes, database mutations/grant changes, migrations, release, CMS publication, payments, runtime acceptance or deployment. Prior activity migration, global demo overlay and inbox return issues remain open.

**Next work package: 0.8 — component architecture**, only after founder instruction. Stop here.

### 2026-12-05 — Phase 0.8 checkpoint: component extraction

Refactored active Home into 12 independent modules and the existing root composition; [detailed component map and actual regression evidence](docs/homepage/PHASE_0_8_COMPONENT_REFACTOR.md). Code [a089fdb](https://github.com/momojdy/tiss_tiss_beta/commit/a089fdb01a64ea4fdf165b7c708c5e7adb6371d2), Habita reference test correction [43cb766](https://github.com/momojdy/tiss_tiss_beta/commit/43cb766c65459832b39be79626148882604bd75a). No host/App.tsx, CMS, feature screen, dependency, database, admin or release changes. Existing UI/behavior retained at source level, native pixel parity not device-certified.

- Verified 34 original declaration/stylesheet round-trips, exact root+feed reconstruction, 39 relative imports, 13 source readback fingerprints, 63 mocked shortcut and 42 mocked gesture comparisons. Added [homepage regression tests](tests/main-home-refactor.test.cjs) and existing CI validation step. Main [CI run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387435866): 25 tests + 63 Konsoliss tests, full TypeScript and Expo web export PASS. Existing Expo validation also passed web export/Chrome mount and relevant tests before unrelated Expo Doctor failure.
- Existing Habita test path corrected, original assertions retained and Habita source tests/full TypeScript pass in rerun. Services browser harness invalid regex (unchanged source), and Expo Doctor 19/20 with three pre-existing SDK 58 patch mismatches remain open; see evidence and rerun statuses in report. No unrelated fixes or version bumps. No actual device screenshot/gesture parity, no production transactions or deployment; CI export artifacts only.
- All Phase 0 work packages covered. This is not full production readiness. Existing discovery, release, permissions and navigation gaps remain planned. **Next: Phase 1.1 — connect location icon**, only on founder instruction. Stop before Phase 1.

### Cross-workspace implementation rule — 2026-12-05

Founder instruction: implement Wantiss consumer (`tiss_tiss_beta`), Business Space/vendor dashboard (within the consumer repository) and Tiss Admin (`tiss-admin`) side by side for each work package. Inspect all three surfaces and the shared backend before modifying a cross-role contract; implement all relevant counterpart changes in the same authorized work package and verify their compatibility. Record per-surface changes, test evidence and deliberate no-change dispositions; do not introduce unrelated changes or advance later packages just to touch every surface. Preserve existing UI except where explicitly authorized or necessary. Work on main only; no premature releases, real-payment tests, separate Supabase project or deployments. When an unresolved business rule or product decision is needed, ask the founder before implementing the affected behavior; record the approved decision rather than assuming it. Maintain the main consumer README as the living progress register and link paired admin work. Technical refactors may proceed within approved scope without inventing policy.

### Phase 1.1 — decision gate (not implemented)

Rechecked active Home MainTabSelector location Pressable (no callback), mainHomeScreen composition, App.tsx host navigation, existing mainSettingsDetailScreen Region & Currency settings, Business Space business country/address/coverage and admin Home preview/editor. Existing account region persists immediately and is not an approved shopping-market selector; business location is source/domain data. No consumer, vendor or admin runtime change yet. Founder approval is needed on whether the location icon selects a shopping country only or a shopping country plus optional region/city within that market; neither should silently change GPS, account region, currency, delivery address or merchant coverage. Preserve distinction from commercial eligibility and do not publish unsupported markets. Phase 1.1 remains open pending answer; actual selector layout, backend registry, persistence and admin market configuration remain their designated packages. No feature activation or database writes.

### 2026-12-05 — Phase 1.1 checkpoint: country-only location entry

Founder approved Option A: **country-only marketplace selection**, separate from account region, physical GPS, delivery address, currency and merchant coverage. [Coordinated implementation and actual validation](docs/homepage/PHASE_1_1_COUNTRY_ENTRY.md). Consumer [1da5f5e](https://github.com/momojdy/tiss_tiss_beta/commit/1da5f5efb3c178e7ea20665b0f278178a7c96c0d), admin [3d765a4](https://github.com/momojdy/tiss-admin/commit/3d765a48b2e67f00ed530844d6fee9154bb61124). Existing pin opens local dismissible shopping-country entry; admin interactive preview mirrors it with byte-identical component and parity test. Vendor address/coverage unchanged (reviewed); no backend writes or new country/feature approval. Entry displays truthful unavailable message until 1.2 builds selector, no fake list. Existing geometry and host route retained.

Consumer homepage/host and Konsoliss tests SUCCESS/SUCCESS; full TS SUCCESS; web export SUCCESS. Admin paired parity SUCCESS, TS SUCCESS, Goodies regression SUCCESS; bundles SUCCESS/SUCCESS. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47391169899) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47391191267). Native authenticated interaction/visual acceptance pending; known earlier CI issues not repaired. No dependency, DB, release or deployment changes. **Stop before 1.2.**

### 2026-12-05 — Phase 1.2 checkpoint: country-only selector interface

[Coordinated selector implementation and evidence](docs/homepage/PHASE_1_2_COUNTRY_SELECTOR.md). Consumer [0478c44](https://github.com/momojdy/tiss_tiss_beta/commit/0478c444a724b508279f2d3bd62b9a527288d6c0), admin [984485b](https://github.com/momojdy/tiss-admin/commit/984485baa6ec3ada85fd6d6791fe2bd777cc6270). Preserved pin, centered dialog and host state; byte-identical selector in both apps with scrollable accessible country rows, caller-controlled indicator, unavailable/loading/empty/error states. No runtime country data until 1.3; no default, confirmation, persistence, permissions or release approval. Vendor country/address/coverage audited and unchanged; no backend work needed. Five component contract tests per repo, synthetic data only in tests; parity and existing regression checks retained.

Consumer homepage/host/selector tests SUCCESS, TS SUCCESS, web export SUCCESS; admin parity/selector tests SUCCESS, TS SUCCESS, Android/iOS exports SUCCESS/SUCCESS, Konsoliss integration SUCCESS. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47392047235) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47392066144). Physical-device acceptance pending; no deployment, dependency or database changes. **Stop before 1.3. Ask founder to approve supported markets and default behavior before implementing backend policy.**

### 2026-12-05 — Phase 1.3 checkpoint: live approved shopping-country catalogue

Founder approved exactly Haïti (HT), Dominican Republic (DO), Philippines (PH), USA (US), Canada (CA). [Coordinated report](docs/homepage/PHASE_1_3_SHOPPING_MARKET_CATALOGUE.md). Consumer [67dc0bc](https://github.com/momojdy/tiss_tiss_beta/commit/67dc0bc88f11e6f6776dc7a4fd32b35b910d6874), admin [3fb5363](https://github.com/momojdy/tiss-admin/commit/3fb5363a82ce749b535c24f4b26246432442efc8). Applied one additive migration [20261204182451](supabase/migrations/20261204182451_wantiss_shopping_market_catalogue.sql) to shared Supabase; both repositories contain identical migration and catalogue adapters. Verified five rows, RLS, authenticated exact ordered read, anon denied (42501), authenticated/anon no writes or truncate; security advisor no catalogue-specific finding. Backend only lists approved markets, not releases or default; no customer preference/region/address/currency or business location changed. Both apps fetch on open through existing client, bounded cancellable read and no fallback, original selector and pin unchanged. Vendor source reviewed, unchanged; no new merchant coverage or admin write permissions. Eight adapter tests per repository plus paired parity and existing regressions.

Consumer catalogue/home/host tests SUCCESS, TS SUCCESS, web export SUCCESS; admin parity/catalogue tests SUCCESS, TS SUCCESS, Android/iOS exports SUCCESS/SUCCESS, Konsoliss integration SUCCESS. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47397993389) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47398014540). Native/device and authenticated HTTP journey not verified; known unrelated broader CI limitations remain. No application or Edge deployment, new dependency or other live data changes. **Stop before 1.4; founder must decide default versus explicit first selection.**

### 2026-12-04 UTC — Read-only Phase 0.1–0.3 re-audit

Read all 595 lines of the supplied master plan and independently rechecked both main branches, Business Space/vendor source and the primary Wantiss Supabase project. [Full paired foundation audit, evidence and decision gates](docs/homepage/PHASE_0_1_0_3_REAUDIT_20261204.md). **0.1–0.3: AUDITED; implementation stopped.** This package changes documentation only: no UI/application/dependency, database, CMS publication, market policy or deployment.

Parallel work arrived during the audit: initial consumer/admin snapshots `6606795`/`0ec6fae` advanced to `dc388af`/`e55d1fc`, adding Phase 1.3 and the live catalogue. Rechecked that new source and Supabase state and reran affected tests. **1.3 is now implemented; the next intended boundary is before 1.4.** The five recorded approved countries match live rows; catalogue read authorization, deterministic adapter/cancellation and paired migration/source parity were inspected. No country/default was invented by this audit. Selection, confirmation, saved preference, discovery eligibility and later admin market mutations remain separate unfinished packages. No default should be inferred from display order or account region.

Live CMS retrieval succeeds but returns no `wantiss.home` content or Home assets; fallback promotional wording is not a real offer. Findings include the Home/shared unread query's mismatch with receipt-privacy grants, disconnected search/channel/promo/feed/cart controls, Home editor validation/native-upload gaps, and migration-version differences requiring reconciliation rather than replay. No finding was repaired or released. Existing source-domain vendor country/address/coverage, prices and checkout remain untouched.

Actual checks: final consumer Home/selector/catalogue tests 34 passed; unchanged CMS/vendor regressions 10/22 passed. Final admin parity/selector/catalogue tests 15 passed; CMS 21 passed/2 skipped and full Goodies scripts 72 passed/2 skipped (overlapping CMS coverage). Both final TypeScript checks pass; configured consumer lint passes. Targeted Home lint records consumer warnings and one existing admin naming-related Hooks lint error; see report. Public endpoint success/invalid-locale/missing-asset read-only checks pass. No device acceptance, authenticated Home publication, new native build or deployment. **Stop before implementation. Before 1.4, ask the founder about no-selection versus an explicitly approved default and confirmation behavior.**

### 2026-12-05 — Phase 1.4 revised checkpoint: detected shopping country and rolling selector

Founder approved current-country auto-selection on verified buyer login, matching the live five-country catalogue; listed Haïti is the fallback for unsupported/unknown location, never an invented ID. This supersedes the initial unconditional Haiti default. Existing foreground permission only (no new login permission prompt); low-accuracy country hint with timeout, no stored coordinates. Manual confirmed market stays in owner-scoped current-login memory, Cancel/back discards draft. No persistence or feature eligibility yet. Centered rolling 48dp list, 92% translucent white card, 8% magenta selected background, no visible radio circles; existing Home outside selector unchanged. Paired admin preview mirrors UI/logic with Haiti preview fallback, no staff GPS or customer writes; vendor location/coverage reviewed and unchanged; shared backend unchanged. [Complete implementation/evidence](docs/homepage/PHASE_1_4_MARKET_SELECTION_CONFIRMATION.md). Final code [a6a8d70](https://github.com/momojdy/tiss_tiss_beta/commit/a6a8d707652b742ae5b88a4dd29200cb59579335) / [68d20e9](https://github.com/momojdy/tiss-admin/commit/68d20e9a0491a401a48ca0916c62d46d8ccc4f35). Earlier admin ScrollView ref type mismatch repaired.

Consumer: homepage/host/catalogue/selection/login/device/wheel tests SUCCESS; Konsoliss SUCCESS; TypeScript SUCCESS; web export SUCCESS. Admin: paired parity and selector/catalogue/selection/wheel tests SUCCESS; TypeScript SUCCESS; Goodies SUCCESS; Android export SUCCESS; iOS export SUCCESS; Konsoliss preview synchronization SUCCESS, operations SUCCESS, isolated integration SUCCESS. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47402137720) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47402163442). Physical-device/GPS and wheel visual acceptance pending; known unrelated CI/foundation findings remain. No DB mutation, dependency or deployment. **Stop before 1.5; approve persistence precedence and any new location permission prompt before implementing.**

### 2026-12-05 — Phase 1.4 follow-up: compact wheel, Content editor states and add countries

[Paired implementation and coverage audit](docs/homepage/PHASE_1_4_WHEEL_CMS_MARKET_MANAGEMENT.md). Removed per-scroll draft updates and competing jump snap; native rolling, fixed pink band, animated settle correction, confirmation guard, 300dp/14dp translucent card and 3 centered rows. Home Content editor now exposes all eight shopping-country copy fields and the actual selector's live/loading/empty/error/unavailable states. Wider app coverage remains OPEN: generic page previews and missing feature editors are not equivalent to runtime screens. Added explicit Super Admin-only add-country review and readback control in Home → Shopping markets · live catalogue, independent of page publication. Applied one shared audited add-only migration 20261204190104, mirrored both repositories. Live rollback-only authorization/valid/invalid/duplicate/audit tests passed; five listed countries unchanged. Vendor location/coverage, account settings and feature-release authority unchanged. No app/Edge deployment, no persistence. Final source [70ba576](https://github.com/momojdy/tiss_tiss_beta/commit/70ba5765f9cb3edc5f420d7562c9f7fe07900c8e) / [0b9463f](https://github.com/momojdy/tiss-admin/commit/0b9463f6d15cfc72849363568dac644bb00df8cf).

Consumer homepage/host/market/device/login tests SUCCESS; Konsoliss SUCCESS; TypeScript SUCCESS; web export SUCCESS; admin selector/catalogue/confirmation/admin/parity SUCCESS; TypeScript SUCCESS; Goodies SUCCESS; Android SUCCESS; iOS SUCCESS; Konsoliss synchronization SUCCESS, operations SUCCESS, isolated backend SUCCESS. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47404598554) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47404623077). Native wheel performance and real authenticated UI/CMS publish acceptance remain pending. Stop before 1.5; only add-country capability of 1.9 brought forward by explicit founder request.

### 2026-12-05 — Shopping-country card height adjustment

Founder requested more height after the compact selector was shortened too far. Normal wheel viewport increases from 144 to 192dp (four 48dp row-heights; symmetric 72dp padding centers the selected row). Short windows retain three rows, very short windows one. Width 300dp, 92% opacity, pink center band, no radio circles, snap interval, scroll/settle handlers, confirmation, CMS bindings and live market administration unchanged. Paired selector tests now assert viewport height and exact center geometry. Native visual acceptance remains pending; no app deployment, market listing or database mutation. Phase 1.5 not started.

### 2026-12-04 UTC — Phase 1.4 independent review

Confirmed founder rule: **current physical country; listed Haïti if unsupported or unavailable**, using existing foreground consent only. Preserved the compact translucent card, centered rolling countries and subtle pink selection without circles. Fixed reproduced web wheel stale-selection behavior and exposed selected state to web assistive technology in both consumer and admin. Incorporated concurrent main wheel guards, copy-state editor and add-only admin country manager; no additional countries were listed. Vendor logic/coverage unchanged; 22 vendor checks passed. Read-only primary Supabase check confirms exactly HT/DO/PH/US/CA and the concurrently added guarded add-market RPC/migration. This review made no backend writes or deployment.

Both TypeScript checks pass. Consumer relevant suites: **61 passed**; admin parity/market suites including mocked manager: **34 passed**. Configured consumer lint passes; targeted market files retain 0 errors/4 warnings. Actual selector Expo web export and Chromium interactions at 390×844, 320×568, 844×390 and 1280×900 pass, including confirm/reopen/wheel centering and visible actions. Fixture harness only; real login/GPS and native gestures/accessibility remain unverified. [Updated paired evidence and limitations](docs/homepage/PHASE_1_4_MARKET_SELECTION_CONFIRMATION.md). **Ready for Phase 1.5 development after saved-manual-choice precedence is decided; stop before implementation.** No preference persistence or deployment.

### 2026-12-04 UTC — Phase 1.5: saved shopping market

Founder approved saved manual country over physical-country detection. Confirm now saves an account-owned market to the shared Supabase database and closes only after acknowledgment. Login loads that preference first; unsaved accounts retain current-country/Haïti initialization without saving the automatic default. Failed loads/saves are retryable; delisted saved choices require explicit replacement. Owner/epoch binding, server RLS/listed-market validation, bounded requests and pending-save guards protect account isolation. Account region, currency, language and vendor coverage remain separate.

Tiss Admin mirrors the actual selector and exposes saving/save-failure/preference-load/retry copy and previews in the Home content editor. Vendor source remains unchanged and compatible. Identical additive migration `20261204192250_wantiss_customer_shopping_preference.sql` is applied once to primary Supabase and mirrored in both repos. No new market, CMS publication, app/Edge deployment or production preference/test-account data.

Both full TypeScript checks pass. Consumer relevant suites 80 passed; admin market/editor/parity 37 passed; vendor 22 passed; admin Goodies 72 passed/2 existing skips and auth 17 passed. Configured consumer lint and targeted checks pass with documented warnings. Twelve rollback-only database authorization checks pass. Actual hook/SDK/selector/admin-preview fixture-browser journeys pass at four screen sizes. [Full paired scope, evidence and limitations](docs/homepage/PHASE_1_5_SAVED_SHOPPING_MARKET.md). Real signed-in native/GPS acceptance remains pending. **Stop before remaining Phase 1.6 synchronization work.**


### 2026-12-05 — Phase 1.5 founder decision correction

Saved preference wins; a delisted saved market proposes listed Haïti as draft only, retaining saved intent until explicit successful confirmation. Failed saves retain the previous effective market and permit retry. Paired selection modules and regression expectations updated on main; new regression execution and native acceptance remain pending. No UI styling, market listing, vendor coverage, database records or deployment changed. Phase 1.6 simultaneous-device conflict policy requires founder approval. Authorized packages must be carried through verification and paired documentation, stopping only for genuine blockers or unresolved founder decisions.


### Phase 1.6 — latest successful account save wins

Founder approved option A. Consumer main now reconciles the account-owned preference and listed catalogue every five seconds and on foreground activation; failed reads retain acknowledged state and retry, in-flight saves and stale account responses are guarded. No new database migration or vendor coverage changes. Existing selector copy and error states remain unchanged. Added mocked lifecycle regression coverage and refreshed only authorized source fingerprints. Admin Phase 1.5 correction CI passed; latest consumer CI, real multi-device/native acceptance and full editor coverage remain pending. Polling is an implementation choice, not instantaneous push synchronization. No deployment. Do not claim full acceptance until remaining verification is complete.


### Phase 1.7 — market-scoped Home presentation (implementation checkpoint)

The existing published Home payload now carries explicit listed-market UUID allowlists for teaser, banner and popup groups. Unknown/absent market, missing/invalid scope, missing published copy or failed fetch hides the affected placement; generic navigation remains. Consumer refreshes on market/account changes, foreground and a 60-second active interval, ignoring stale responses. This is public editorial targeting, not authorization of products, offers, pricing, feature release or checkout. Existing source-domain authorities and vendor coverage remain unchanged. No new migration or deployment. Admin paired editor/preview and CI acceptance must be verified; native acceptance from 1.5/1.6 remains outstanding.

Phase 1.7 follow-up: built-in sample commercial claims cannot qualify for a targeted placement even if copied into a draft; staff must replace them. Preview pin confirmation updates only local preview context. Consumer initial implementation: CI 47416048681 passed TypeScript/export and 82 Home/market/host checks plus 22 vendor regression checks. Subsequent follow-up CI pending. Unrelated Services preview workflow 47416048798 failed with malformed regex in its own test. No deployment or live CMS publication.


### Phase 1.8 — optional foreground location consent

No automatic permission prompt at login. Explicit Use current country action in the existing shopping selector may request foreground permission only when the OS allows it; denial, unavailable or unsupported results retain manual draft and effective preference. Matching listed country updates draft only, then Confirm uses existing account-bound save. No background request, coordinate storage, new location tracking or vendor change. Admin editor exposes all consent copy and synthetic permission states without requesting staff GPS. Consumer permission purpose text updated; native rebuild required for OS copy. No schema/deploy changes. Exact original master-plan 1.8 wording not retrievable here; conservative explicit opt-in chosen over unsolicited login prompt. Automated/native acceptance pending.

Phase 1.8 follow-up: permission action limited to verified ready buyer context; short-screen wheel reserves room for consent controls. Added actual selector and connected-wrapper regressions for disabled controls, duplicate requests, country draft only, denial, unsupported country and cancellation. Admin interactive phone pin simulates selected preview country; no native location API in admin. Phase 1.7 final consumer TypeScript/build CI 47416497229 and admin CI 47416523757 passed; full Expo workflow remains failed and native acceptance not certified. No publication/deployment.


## Mandatory phase-completion report format (founder instruction, 2026-12-05)

Apply to every Wantiss implementation package and future phase, not only the homepage. Keep both repositories' progress reports synchronized. The founder's approved Phase 1.3 report is the model. Complete the authorized package and its acceptance checks, then report in this order:

1. **Delivered functionality:** exact phase ID and status, approved business rules, implementation results and authoritative data, with a compact table when applicable.
2. **Cross-workspace integration:** status table for Consumer (Tiss Tiss Beta), Tiss Admin, vendor dashboard/Business Space, shared Supabase and both READMEs. Include relevant Content Editor coverage, translations, permissions and draft/publish/readback. Distinguish tested integrations from reviewed/no-change workspaces.
3. **Regression checks:** actual passed/total counts, database authorization/readback, source parity, TypeScript, builds/exports, native and end-to-end tests as applicable. Link exact CI runs; distinguish passed, failed, running, skipped and not run. Never substitute an earlier commit's success for later changes. Fix phase-related failures rather than bypassing checks.
4. **Repository evidence:** implementation and documentation commit hashes/links for both main branches, migration IDs and application status where relevant, and detailed technical report link. State all limitations, outstanding acceptance, unrelated pre-existing issues, deployment and live data changes.
5. **Phase progress:** percentage, implemented/total count and complete numbered parent-phase checklist. Separately identify acceptance-complete, implemented but verification outstanding, pending and blocked; never count incomplete acceptance as certified completion. Homepage Phase 1 has nine packages: 1.1 Connect location icon; 1.2 Country selector interface; 1.3 Backend-supported markets; 1.4 Selection and confirmation; 1.5 Save market preference; 1.6 Cross-session synchronization; 1.7 Market-specific content eligibility; 1.8 Unsupported markets and permissions; 1.9 Administrative market controls. Use the governing plan's actual list for subsequent phases.
6. **Next phase/business decision:** identify exact next package. Only request approval if a genuinely unresolved founder-owned decision prevents implementation; show options, consequences and recommendation. Never re-ask recorded decisions or request redundant permission for already authorized work. If no decision is required, say so. End with actual completion status and stopping boundary.

Standing execution rule: main only; preserve approved UI; coordinate affected workspaces; finish authorized work rather than stopping after partial changes; update both READMEs with verifiable evidence. Do not certify unperformed tests, invent results or hide blockers. No deployment without separate authorization. This instruction supersedes older requirements for redundant approval between already authorized packages, but not genuine founder decisions or technical blockers.


### 2026-12-05 — Phase 1.9 administrative market controls

Implemented and scoped automated acceptance verified. [Detailed technical report](docs/homepage/PHASE_1_9_ADMINISTRATIVE_MARKET_CONTROLS.md). Consumer 84/84 Home and 22/22 vendor checks, admin 43/43 market/editor/parity checks, TypeScript and exports pass. Live migration 20261204202608 applied and mirrored; rollback-only role, update, delist/relist, reorder, stale-edit, audit and saved-preference checks pass, original five countries unchanged. Native authenticated journeys remain outstanding; pre-existing Expo Doctor mismatch remains. Phase 1 implementation 9/9, full acceptance not certified. No deployment. Next: Phase 2 after the authorized boundary; no new business decision needed for 1.9.

### 2026-12-04 UTC — Independent Phase 1.6–1.7 audit and corrections

**Scoped verification passed after repairs.** Latest successful saved market remains authoritative; foreground-only bounded reconciliation now recovers stalled reads and failed startup. Home content requests have cancellation/deadlines and hide stale placements on failure. Database-side Home publication validates current listed-market UUID scopes, closing the stale-editor bypass; admin refreshes catalogue after rejection. A reproduced landscape Confirm clipping issue is covered by regression and the concurrent 1.8 adaptive-wheel fix was retained. Founder explicitly kept the real listing feed in Phase 7; 1.7 is scoped to existing editorial placements. Concurrent 1.8/1.9 work preserved.

Consumer correction [5844f85](https://github.com/momojdy/tiss_tiss_beta/commit/5844f85b1d53bc43c2b23043a983ad38df9902aa); paired admin [9540796](https://github.com/momojdy/tiss-admin/commit/95407964416ab2a49bc1fb61d1274625a434f1b7). Applied/mirrored additive migration `20261204202458_wantiss_home_market_publication_validation.sql`; 12 rollback-only validation cases pass, no test content/account remains, five markets and existing preference unchanged. Both TypeScript checks pass; consumer 92, admin market/editor/parity 45, vendor 22, consumer CMS 10, admin Goodies 72/2 existing skips and auth 17 pass. Configured/targeted lint has no errors; warnings documented. Actual two-session Home and admin preview checks pass at four screen sizes; fixture HTTP only, no real signed-in/native acceptance or CMS publication. No app/Edge deployment.

[Full audit, findings, cross-workspace table, evidence and numbered progress checklist](docs/homepage/PHASE_1_6_1_7_AUDIT_20261204.md). Current implementation progress remains 9/9 (100%); complete native acceptance is not certified. Audit stops here; concurrent Phase 2.1 was preserved and Phase 2.2 was not started by this audit. No further business decision is needed for the completed corrections.


### 2026-12-05 — Phase 2.1 channel selection

[Technical report and exact Phase 2 roadmap](docs/homepage/PHASE_2_1_CHANNEL_SELECTION.md). Seven stable channel IDs now drive the actual consumer screen and paired admin phone preview. For you default, Categories connected, account-scope guard, shared copy and editable pending-content state. No fake feed data, no new database or vendor logic, no deployment. Scoped automated acceptance passed. Consumer 86/86 Home and 22/22 vendor tests; Admin 44/44 market/channel/parity, 74/74 Goodies, 12/12 Konsoliss. TypeScript, consumer web export and admin Android/iOS export passed. Existing unrelated Expo Doctor/Services failures and native acceptance remain outstanding. Phase 2 implementation 1/8 (12.5%); stop before 2.2.


### 2026-12-05 — Phase 2.2 shared channel data contract

[Technical report](docs/homepage/PHASE_2_2_CHANNEL_CONTRACT.md). Versioned shared channel request/page/error/resource/transport interfaces and runtime envelope validation mirrored byte-for-byte. Existing consumer and admin pending presentation uses the contract, with no UI redesign, fake results, new database or vendor authority. Six new contract tests passed; corrected consumer CI 47423454343 passed (98/98 Home/market/channel/auth/host, 63/63 Konsoliss, TypeScript/web export). Broader CI 47423454489 passed Goodies cross-role 47/47, settlement and Edge validation; existing Expo Doctor mismatch persists. Admin final CI 47423258942 passed (52/52 Home/market/channel/parity, 74/74 Goodies, 12/12 Konsoliss, backend tests and Android/iOS exports). Native acceptance remains outstanding. Domain payload validation and retrieval remain explicitly deferred. Phase 2 implementation 2/8 (25%). No deployment. Stop before 2.3.


### 2026-12-05 — Phase 2.3 independent channel content mechanism

[Technical report](docs/homepage/PHASE_2_3_INDEPENDENT_CHANNEL_CONTENT.md). Both applications share isolated source selection, validated initial retrieval, bounded cancellation, stale account/market/channel masking and truthful pending fallback. Seven mirrored tests cover the controller and actual hook. No real commercial source registered before authoritative context/discovery adapters, no cache/scroll/error UI introduced ahead of their packages. Final scoped CI passed: consumer 47424594959 (105/105 Home/market/channel/auth/host, 63/63 Konsoliss, TypeScript/web export); admin 47424602033 (60/60 Home/market/channel/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript and Android/iOS exports). Native/live authenticated feed acceptance remains outstanding. Broader consumer Edge and settlement jobs passed; overall workflow readback timed out. No UI redesign, database mutation, live CMS publication or deployment. Phase 2 implementation 3/8 (37.5%); stop before 2.4.


## Mandatory UI state completeness and visual continuity (founder instruction, 2026-12-05)

Applies to all Wantiss features and implementation phases, not only Home. Every affected customer/vendor/admin screen or independently loaded component must account for its applicable states: initial/pending or not-yet-connected, loading, populated/ready, true empty, partial, refreshing, pagination/loading more, offline or stale, recoverable error with or without data, permission denied, unavailable/disabled, and submission/success/failure where relevant. Distinguish genuine empty results from an unconnected source or failed request. Do not mark a state as implemented or verified if it is only a type definition, fixture, or future dependency. Explicitly document non-applicable and deferred states with their owning phase.

Visual continuity is required even without live data. Preserve approved geometry, colors, spacing, hierarchy, animations and interaction patterns; do not strip decorative placeholders, skeletons or neutral layout elements merely because actual data is unavailable. Decorative placeholders must be recognizable as non-commercial, non-actionable and inaccessible as listings. Never show invented offers, prices, ratings, merchants, stock, countdowns or fake success. Real offers remain subject to published/source-authorized market eligibility and expiry; unavailable promo slots may use neutral decorative presentation, never a fabricated promotion or clickable redemption. Do not present missing/failed data as a successful empty response. Clear unauthorized or expired private data rather than preserve it for appearance.

For every applicable state: design and implement an intentional presentation (including short/narrow screens and accessibility); provide safe recovery actions where appropriate; keep customer-facing copy and eligible assets editable in Content Editor; include matching isolated state previews with no live customer-data mutation; test transitions, cancellation, invalidation and role/market isolation, plus visual acceptance. Preserve earlier approved business rules and feature-specific workflows. Add a state coverage/acceptance table to each phase report and record exact test and preview evidence. A blank or visually unfinished page is not an acceptable substitute for a designed state.

Home follow-up before further channel work: founder raised restoration of the original colored masonry tiles and promotional layout with an overlaid state message after 2.3. Proposed direction is neutral decorative tiles and non-commercial promo placeholders, with state messaging scoped to the affected content region and normal navigation usable. Founder subsequently approved implementation. The original mosaic, teaser and banner geometry has been restored with neutral decorative art and a state message, using shared Consumer/Admin components. Keep live promo eligibility unchanged. Phase 2.4 has not been started.


### Home visual state restoration — pre-2.4 corrective package

[Technical report and 14-state acceptance matrix](docs/homepage/HOME_VISUAL_STATE_RESTORATION.md). Original colored geometry restored, with non-commercial fallback art and prominent messages. Real CMS/market loading, error, retry and offline connected; 14 state layouts, 30 editable text fields and isolated admin state previews. Populated feed integration remains dependent on authorized discovery providers, not fabricated listings. Admin final CI 47427464361 passed (67/67 Home/market/channel/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript and native exports); consumer final CI 47427444783 passed (113/113 Home/market/channel/auth/host, 63/63 Konsoliss, TypeScript/web export). Broader CI 47427444753 passed Edge, settlement, Goodies cross-role 47/47 and web export but failed known Expo Doctor mismatch. Native visual testing and live CMS publication not performed. Phase 2 remains 3/8 (37.5%); stop before 2.4. No deployment.

### 2026-12-04 UTC — Full Phase 1.1–1.9 audit

**9/9 implementations present; scoped automated/database/browser verification passes after corrections.** Rechecked the complete country-only selector, saved-manual-over-physical precedence, listed Haïti fallback, confirmation/persistence, foreground synchronization, scoped editorial targeting, optional consent and administrative controls. Real listing feed remains in Phase 7 by founder decision. Fixed admin readback recovery after concurrent edits/unlisting, bounded/cancellable administration requests, consumer/server Unicode length mismatch and offscreen Manage controls for valid long names. Normal UI and vendor coverage preserved; later-phase work retained.

Both TypeScript checks pass. Consumer Home/market/channel/auth/host 114 passed; admin 74 passed; vendor 22 passed; admin Goodies 72 passed/2 existing skips and auth 17 passed. Lint has no errors; baseline manager warnings documented. Consumer/two-session/admin-preview and actual manager journeys pass at four sizes; eight maximum-name layout cases pass. Live rollback-only SQL: 44 role/data/control cases + 12 publication cases, with 8/8 deployed function bodies matching migration source. Five countries and existing customer preference unchanged; no test user/staff/audit/content remains. No new migration, app dependency, CMS publication or app/Edge deployment.

Consumer [719004d](https://github.com/momojdy/tiss_tiss_beta/commit/719004d304f0d49b69f349d29c3b7518e75f6fd6), admin [9c4d468](https://github.com/momojdy/tiss-admin/commit/9c4d4683cbcc809445966a62444ecf959081cd7b). [Full nine-package checklist, integration matrix, failures reproduced, evidence and native acceptance gate](docs/homepage/PHASE_1_FULL_AUDIT_20261204.md). Implementation progress 100%; full native/release acceptance remains uncertified. No existing native simulator/current-source artifact was available and no billed session/build was started. Stop after this audit; no new phase or business decision was introduced.


### 2026-12-05 — Phase 2.4 independent channel scroll positions

[Technical report](docs/homepage/PHASE_2_4_CHANNEL_SCROLL.md). Founder-approved grey-to-yellow masonry correction, existing pink/yellow pattern and all state designs preserved. Shared session-only scroll memory and measured restoration for seven channels, scoped to account/effective market, stale activation cancellation and existing carousel preservation. Consumer and Admin parity verified; ref typing corrected and final scoped CI passed: consumer 47431976868 (123/123 Home/market/channel/host, 63/63 Konsoliss, TypeScript/web export); admin 47431997642 (83/83 Home/market/channel/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript and Android/iOS exports). Broader final consumer Expo run 47431976947: settlement and Edge jobs passed; overall validation remains running at readback. Native visual and scroll acceptance not certified. Phase 2 implementation 4/8 (50%). No schema, vendor, CMS publication or deployment change. Stop before 2.5.

### 2026-12-04 UTC — Simplified shopping-country selector (founder correction)

**Customer-facing copy rule:** keep interactions concise. Do not add unsolicited explanatory helper paragraphs, redundant detected/success messages or extra actions when the selection itself communicates the result. Keep necessary loading, failure/retry and explicit confirmation controls. The country selector now shows its title, centered country wheel with the existing subtle pink highlight, Cancel and Confirm; no optional-location explanation, Use current country button or Country detected message.

Selection rules remain: saved manual country wins; otherwise highlight the listed physical country using existing foreground consent, falling back to listed Haïti when unsupported/unavailable. No automatic permission prompt, invented country, silent preference save, change to vendor coverage or extra location action. If Haïti is unlisted and no eligible choice exists, do not select another market automatically. Explicit Confirm still saves; Cancel discards draft. This correction supersedes earlier optional-location-action and six-state-preview descriptions.

Consumer and admin selectors/wrappers/copy are mirrored; Content Editor retains all 12 active selector text fields and existing loading/error/empty/unavailable/persistence previews. Removed obsolete optional-location fields, permission-action specimens and unused consent-request wiring; old published keys are ignored. No vendor or Supabase schema/data change required. Preserved concurrent Phase 2.4 work.

Verification: consumer 121 passed; admin 82 passed; both TypeScript checks and configured consumer lint pass. Targeted changed consumer lint: 0 errors / 7 hook-dependency warnings. Fixture-browser automatic-context selection: 20 cases across 390×844, 320×568, 844×390 and 1280×900 verify supported/unsupported/unavailable/manual-override/missing-fallback behavior, centered highlight, reachable confirmation and absence of retired copy even when old keys are supplied. Existing actual Home two-session/save-failure/retry/admin-preview journeys pass at all four sizes with zero page errors. Fixture country contexts do not certify native GPS/OS behavior; native acceptance remains pending. Phase 1 implementation remains 9/9; no new numbered phase started and no deployment.

Code: [consumer c51d56f](https://github.com/momojdy/tiss_tiss_beta/commit/c51d56f8d8a1c12b134fd6ab1ec7796e5c7326b2), [admin f8b5c7f](https://github.com/momojdy/tiss-admin/commit/f8b5c7f0004a1b8d6e3555cd687eacf1af99686f).


### 2026-12-05 — Phase 2.5 channel caching

[Technical report](docs/homepage/PHASE_2_5_CHANNEL_CACHING.md). Shared private session-memory LRU (four complete initial pages, maximum 60s or earlier server validity), scope/source/context invalidation, known offline/background purge, authorization purge, expiry timer and active-only cancellation. Consumer hook lifted above keyed scroll body; Admin matching isolated preview. Preserve all fourteen states, neutral Discover/Explore and pink/yellow palette. No live commercial provider, private disk storage, schema or publication changes; later discovery and 2.6–2.8 remain distinct. Final scoped CI passed: consumer 47433300165 (127/127 Home/market/channel/host, 63/63 Konsoliss, TypeScript and web export); admin 47433320306 (88/88 Home/market/channel/parity, 74/74 Goodies, 12/12 Konsoliss, isolated integration, TypeScript and Android/iOS exports). Broader Expo workflow 47433300136: settlement and Edge jobs passed; overall validation still running at final readback. Native/live feed acceptance outstanding. Phase 2 implementation 5/8 (62.5%); stop before 2.6. No deployment.


### 2026-12-05 — Phase 2.6 channel loading and recovery

[Technical report and state coverage](docs/homepage/PHASE_2_6_CHANNEL_RECOVERY.md). Shared guarded retry/refresh, retry cooldown across channel revisits, valid same-context retained data, expiry and authorization purge. All fourteen existing state designs and 30 editable text fields preserved; Admin isolated previews, matching source, no fabricated data or production provider. Consumer final CI 47435118795 SUCCESS: 128/128 Home/market/channel/auth/host tests, 63/63 Konsoliss tests, TypeScript and web export passed. Admin final CI 47435145107 SUCCESS: 89/89 Home/market/channel/parity, 74/74 Goodies admin, 12/12 Konsoliss, isolated integration, TypeScript and Android/iOS exports passed. Zero failures/skips in these suites. The expanded hook test and disabled-retry accessibility test passed in each. Broader Expo workflow 47435118760 passed lint, TypeScript, web export, Chrome mount, Edge and settlement jobs, but Expo Doctor failed; final overall conclusion was not yet available at readback. No claim of full production readiness. Native device/live feed acceptance remains outstanding. Phase 2.6 scoped automated acceptance passed; 6/8 packages implemented (75%). Stop before 2.7. Actual populated renderer, append and live authenticated/native acceptance remain deferred. Phase 2 implementation 6/8 (75%); stop before 2.7. No deployment.


### 2026-12-05 — Phase 2.7 administrative channel controls

[Technical report](docs/homepage/PHASE_2_7_ADMINISTRATIVE_CHANNEL_CONTROLS.md). Home CMS channel_order supports all seven IDs, enable/disable/reorder, isolated draft preview, deterministic fallback, cache invalidation and exact publication readback. Applied and mirrored migration 20261204221459; rollback-only actual CMS RPC tests passed, no Home version or test account remains. All existing states and visual design preserved. Final Consumer CI 47436899748 SUCCESS: 132/132 Home/market/channel/auth/host tests, 63/63 Konsoliss, TypeScript and web export passed. Final Admin CI 47436967616 SUCCESS: 93/93 Home/market/channel/parity, 74/74 Goodies admin, 12/12 Konsoliss, isolated integration, TypeScript and Android/iOS exports passed. Zero failures or skips in these suites. Broader consumer Expo 47436899754 passed lint, typecheck, web export, Edge and settlement; remaining validation was running at final readback. Native and external HTTP publish-to-consumer acceptance remain outstanding. Live rollback-only database validation passed; zero fixture records and no Home versions remain. Scoped Phase 2.7 automated acceptance passed; 7/8 packages implemented (87.5%). Stop before 2.8. Native/live HTTP publication acceptance and old-client/locale compatibility remain outstanding. Phase 2 implementation 7/8 (87.5%); stop before 2.8. No deployment.


### 2026-12-05 — Phase 2.8 horizontal scrolling and gestures

[Technical report](docs/homepage/PHASE_2_8_HORIZONTAL_GESTURES.md). Shared responsive carousel gestures, horizontal/vertical arbitration, safe cancellation, original animation/layout, accessibility and independent scroll axes. All existing Home states retained. Admin final CI 47438959859 passed (99/99 Home/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript and Android/iOS exports). Corrected Consumer 47438932758 passed (138/138 Home/host, 63/63 Konsoliss, TypeScript/web export); Final Consumer 47439447583 SUCCESS: 138/138 Home/host, 63/63 Konsoliss, TypeScript and web export passed, zero failures/skips. Final Admin 47438959859 SUCCESS, 99/99 Home/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript and Android/iOS exports. Final browser workflow 47439447419 SUCCESS: actual isolated React Native Web touch and wheel interactions passed at 320, 390 and 430px, no page errors; each header scrolled 165px, category carousel expanded to 244px and collapsed to 88px, vertical gesture did not expand carousel, categories offset 313px and For you 140px restored within 12px tolerance, final channel dispatch and scroll lock assertions passed. Screenshots and JSON: https://github.com/momojdy/tiss_tiss_beta/actions/runs/47439447419/artifacts/15897820049 . Native installed-device and live-authenticated provider acceptance remain outstanding; original phase 2 roadmap implemented 8/8 (100%), not whole-app production certification. No Phase 3 work or deployment. Browser fixture uses actual shared Home components without customer data; native installed-device acceptance outstanding. Phase 2 implementation 8/8 (100%), native acceptance remains outstanding. No live publication or deployment. Stop before Phase 3.


### 2026-12-05 UTC — Independent full Phase 2.1–2.8 audit

**8/8 foundation packages implemented; scoped automated/database/browser checks pass after administrative recovery repairs.** Reviewed actual selection, shared contract, independent source mechanism, per-channel scroll, bounded cache, loading/errors, admin enable/disable/order and horizontal gestures. Preserved UI, concise country selector, market rules and future real-feed/Phase-13 boundaries. Corrected failed CMS load enabling edits/claiming emptiness, duplicate save/publication callbacks, mismatched draft readback, and unbounded/late request handling. Seven actual-editor/request regressions added to admin CI; Reload must establish fresh authority after uncertain writes.

Consumer 138 passed; admin 106 passed; vendor 22 and consumer Konsoliss 63 passed; admin Goodies 72 passed/2 existing skips and auth 17 passed. Both full TypeScript checks, configured consumer lint and full consumer web/admin Android+iOS exports pass. Targeted changed admin lint: zero errors/16 warnings, no suppressions. Thirteen shared modules plus existing migration match. Actual consumer/two-session/admin preview journeys pass at four sizes, editor failure/reorder/save/publish/mismatch/timeout at phone+desktop, independent touch/wheel/scroll restoration at 320/390/430px; zero page errors. Primary Supabase 158 rollback checks pass (127 valid subsets +31 role/privacy/invalid/atomicity/audit cases). Zero fixture records, zero Home versions; five markets and existing customer preference unchanged. No new migration, dependency, live publication or deployment.

Consumer [0ebc7eb](https://github.com/momojdy/tiss_tiss_beta/commit/0ebc7eb8a333bcbb8278bd0c6fb44b0f1cb03f98), admin [5482b0e](https://github.com/momojdy/tiss-admin/commit/5482b0e61fce718d5577d4bdd61b805af813ffdb). [Full eight-package checklist, integration/state matrices and observed evidence](docs/homepage/PHASE_2_FULL_AUDIT_20261205.md). Phase 2 implementation 100%; full native-device/live authenticated provider acceptance remains uncertified. No verified production provider is fabricated by the fixture tests. Stop after this audit; next numbered package is Phase 3.1, not started. No unresolved business decision blocks these fixes.


### 2026-12-05 — Read-only foundation and Phase 1–2 checkpoint reconciliation

Audit baseline: consumer [81756f5](https://github.com/momojdy/tiss_tiss_beta/commit/81756f50d0f1684d85ce190248fc0ed13bc72030), admin [d93c403](https://github.com/momojdy/tiss-admin/commit/d93c40327835cf305b8ef9da0e07880c401d1ded). Read the complete 595-line founder master plan. Reconciled existing reports with current main source, tree/blob identities, relevant live PostgreSQL metadata and existing CI job results. **Phase 0: 0.1–0.5 audited; 0.6–0.7 architectural specifications; 0.8 component refactor implemented. Phase 1: 9/9 implemented; Phase 2: 8/8 implemented. Native/release acceptance remains outstanding. Next new package: 3.1 (search input and keyboard behavior), not 1.5.** Earlier checkpoint text is historical.

- Consumer: actual Home root composes extracted modules; market confirmation, owner-scoped preference persistence and five-second foreground reconciliation, market-targeted CMS, seven-channel state, guarded read contract, scroll memory, bounded session cache, retry/recovery and gestures are wired. No live channel provider or server-issued discovery context is registered; pending is not a populated or genuinely empty feed. Search input and slogans exist but submit, scanner and camera are not functional. Teaser taps remain console-only; campaign destinations and most dock actions remain later-package work. Keep original UI and neutral decorative states.
- Admin: actual HomePageEditor supports shared selector/copy/state previews, market administration, targeting, channel enable/disable/reorder, save/publish/readback. Preview does not save shopper preferences. Vendor/Business Space remains separate: merchant country, source listing and feature activation remain business-scoped; no shopper-market changes. Existing broad business_features grants and owner/admin management policy require scoped release-control review; no exploitation or full security certification claimed.
- Primary database only: 473 applied migration entries; six homepage versions (20261204182451, 20261204190104, 20261204192250, 20261204202458, 20261204202608, 20261204221459) present and all six repository migration blobs identical. Five listed markets HT/DO/PH/US/CA, no extras. RLS enabled on market, preference and CMS tables. Authenticated catalogue SELECT only, preference SELECT plus narrow INSERT/UPDATE column grants with own-account and listed-market checks. Both internal publication validators exist and are not executable by ordinary client roles. No wantiss.home content versions or home-prefixed assets found; wantiss_activity still absent. Full historical migration reconciliation and live role/HTTP/native acceptance are not repeated in this read-only checkpoint.
- Existing CI job evidence independently read back: [consumer validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47439447583), [admin validation](https://github.com/momojdy/tiss-admin/actions/runs/47438959859), [browser gestures](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47439447419) all SUCCESS. Prior technical report records consumer 138 Home/host + 63 Konsoliss; admin 99 Home/parity + 74 Goodies + 12 Konsoliss, TypeScript/web/native exports and isolated browser gestures. Counts are prior report evidence, not newly executed tests. Existing Expo Doctor/Services issues and native device/live CMS publication remain open. Manifest and lockfile root SDK declarations checked (Expo 58, React Native 0.88.1, Node >=22.13.0); no fresh dependency installation or device test performed.
- No source/UI/SQL/market/customer data/CMS/Edge/deployment change. Documentation-only checkpoint on main. No new business decision made. Search package 3.1 remains untouched; real cross-feature search depends on Phase 5.

**Standing completion-report format (founder instruction):** after every authorized small package, update both READMEs and report (1) scope and actual status; (2) consumer, Tiss Admin, vendor and Supabase integration matrix including deliberate no-change dispositions; (3) actual regression/security/state coverage results and separately identified native/live limitations; (4) main commit and CI links, migration and deployment status; (5) numbered parent-phase checklist and implemented/total percentage, separately from acceptance-complete status; (6) exact next package, genuine unresolved founder-owned decisions only, options and recommendation if needed, and explicit stop. Preserve earlier approvals and existing UI; do not invent markets, repeat already recorded decisions, certify unrun tests or deploy. Coordinate all relevant workspaces within each authorized package.


### 2026-12-05 — Phase 3.1 search input and keyboard (implementation checkpoint)

[Technical report](docs/homepage/PHASE_3_1_SEARCH_INPUT.md). Shared local input and submit controls, native Search key, blank focus, truthful unavailable state for nonblank submission, editable copy, account/market isolation, narrow-width protection, interactive Admin preview and unchanged edit mode. No actual search transport, history, analytics, scanner/camera, vendor or database changes. Phase 3 implementation 1/13; verification pending. No deployment. Stop before 3.2; discovery prerequisites remain.


### 2026-12-05 — Phase 3.1 verification readback

[Paired report and evidence](docs/homepage/PHASE_3_1_SEARCH_INPUT.md). Consumer 144/144 Home/host, 63/63 Konsoliss and TypeScript/web export SUCCESS; Admin 112/112 Home/parity, 74/74 Goodies, 12/12 Konsoliss, TypeScript, Android/iOS exports and isolated integration SUCCESS. Final [browser run 47482948285](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47482948285) passed actual search input/button/keyboard at 320, 390 and 430px; existing independent gesture fixture also passed. First combined browser fixture failed carousel collapse after successful search checks; independent rerun passed, combined full-screen acceptance remains outstanding. Initial Admin ref typing failure corrected. Native keyboard/IME, live CMS publication and full-screen acceptance remain unverified; existing Expo Doctor mismatch remains. No application deployment, vendor source, dependency, SQL or migration changes. Implementation 1/13 (7.7%); next 3.2 depends on Phase 5. Stop here.


### 2026-12-05 — Phase 3.2 dependency audit; founder Phase 3.6 instruction

[Paired technical report](docs/homepage/PHASE_3_2_SEARCH_BACKEND_DEPENDENCY.md). **3.2 BLOCKED**, not implemented: current source and live schema rechecked (473 migrations, five listed markets); no verified shared discovery/search contract, eligible source projection, release gate or universal search API. Master plan requires Phase 5; do not create parallel or mock retrieval. Keep 3.1 available-state feedback and 1px gold outline. **Phase 3.6 founder-approved order: Wantiss → Sell Joy → Buy Happiness**, repeat from Wantiss; preserve original slogan fonts/typography and animation; mirror in Tiss Admin and retain CMS editing. No carousel changes until 3.6. Phase 3 implementation 1/13 (7.7%). Documentation only; no source, vendor, Supabase, migration, CMS, payment or deployment changes. Next recommended package 5.1 (dependency-first), only on founder instruction; return to 3.2 after verified prerequisites. Stop here.


### 2026-12-05 — Phase 5.1: dependency-first execution and universal listing contract

**Why the phase order changes:** the master plan section 6 states that phase numbers are stable identifiers, not mandatory chronological execution. Phase 3.2 (real universal search), 3.7–3.9 and 3.12 require verified Phase 5 discovery infrastructure. Founder authorized 5.1 before 3.2; no renumbering, skipping or waiving requirements. Work through authorized 5.2–5.17, verify Goodies 6.1/required end-to-end discovery slice, then resume 3.2 and remaining Phase 3 packages as dependencies permit; Phase 4 remains outstanding. Continue to coordinate consumer, Tiss Admin, vendor and Supabase in each relevant package. No duplicate transactional/search datastore or temporary fake results. Phase 3.6 remains Wantiss → Sell Joy → Buy Happiness with original typography/animation and 1px gold outline.

[Phase 5.1 contract and acceptance report](docs/homepage/PHASE_5_1_UNIVERSAL_LISTING_CONTRACT.md). Shared v1 validated projection, stable feature/kind/source reference, typed listing target, exact minor-unit money, price variants, media proportions/access, explicit availability/market UUIDs, source/time/expiry metadata, strict allowlists and Phase 2.2 envelope integration. Synthetic tests registered; Admin parity required. Read-only preflight confirmed five market UUIDs and current source field differences; no live provider, new index, API, migration, CMS/vendor/UI or deployment changes. Phase 5 implementation 1/17 (5.9%), scoped CI pending; Phase 3 remains 1/13, 3.2 BLOCKED. Next 5.2 only on founder instruction. Stop here.


**Phase 5.1 scoped verification:** Both Home regression suites (including new contract cases and Admin parity assertion) and TypeScript passed; Consumer Konsoliss regression and Admin Goodies regression/Android export passed. Full build/integration CI was still running at observation. See the [technical report](docs/homepage/PHASE_5_1_UNIVERSAL_LISTING_CONTRACT.md) for run links, acceptance boundaries and decisions. Next numbered package: 5.2 — audit listing tables across features; 3.2 remains blocked.


### 2026-12-05 — Phase 5.2: cross-feature listing source audit + founder feature-name search requirement

[Complete 20-feature source/admission register](docs/homepage/PHASE_5_2_LISTING_SOURCE_AUDIT.md). Read actual consumer/admin source trees, entry/data authorities, vendor/admin publication paths, 147 live application relations/views, 473 migrations, relevant columns/RLS/grants/routine signatures and aggregate source status. Four candidate families: Goodies products/stores (1 approved+available product, 1 live schedule), Stayz (6 paused, zero published), Frenzies (6 open tournaments), Konsoliss (16 routes, zero verified and request-enabled); counts are not admission. Sixteen other feature integrations gated. No universal provider registered; generic vendor listings/feature_orders and publication routines not identified, empty legacy products excluded. No database/schema/release/checkout changes. **Founder requirement:** typing Goodie returns the Goodies feature result with its existing official logo, separate from commercial listings; same for other eligible features. Shared isolated feature-name matcher with verified 19 default asset mappings and explicit authorization input; live release/context and result UI/routing still pending 3.2/3.7/3.9/5.11. No search UI or carousel changes; retain 1px gold and original typography/order instruction Wantiss → Sell Joy → Buy Happiness. Phase 5 addressed 2/17 (5.1 implemented; 5.2 audited), next 5.3 design shared discovery index only on founder instruction. 3.2 remains blocked; no skipped phases or renumbering. CI pending at checkpoint; no deployment.


**Phase 5.2 scoped verification:** Consumer and Admin Home regression, four new feature-name/logo tests in each, Admin byte-parity assertion and both TypeScript checks passed. Consumer Konsoliss and Admin Goodies regressions passed; remaining current build/integration CI not yet verified. Prior 5.1 complete scoped CI workflows now confirmed successful. See [audit report](docs/homepage/PHASE_5_2_LISTING_SOURCE_AUDIT.md) for evidence. Feature-name matcher is not live search results/routing; 3.2/3.7/3.9 remain dependent. Phase 5.2 complete as audit; next 5.3.


### 2026-12-05 — Phase 5.3 shared discovery index design

[Paired architectural design, logical schema, lifecycle/acceptance protocol](docs/homepage/PHASE_5_3_DISCOVERY_INDEX_DESIGN.md). Master plan 5.3 is design-only; 5.4–5.6 implement synchronization. Fresh live read-only preflight: PostgreSQL 17.6, 473 migrations, no discovery objects, existing private schema client USAGE and public default grants, confirmed source keys/triggers/indexes. Selected dedicated non-exposed relational candidate index, normalized market/category dependencies, transactional coalescing invalidation, scope epoch barriers, bounded worker lease/CAS, tombstone cleanup and current authoritative source validation before ranking/at action. Existing domain prices/stock/orders/bookings remain authoritative; no source writes, migration, ACL change, API, new dependency, UI/CMS/vendor change or deployment. All providers gated; Goodies first only upon verified 6.1. Shared 13-case executable **abstract design model** passed in JS environment (not real PostgreSQL concurrency/authorization). Prior 5.2 Consumer 47486953719 and Admin 47486964692 full scoped CI now SUCCESS; broader Expo Doctor failure remains. Phase 5 addressed 3/17 (17.6%): 5.1 implemented, 5.2 audited, 5.3 design complete; 3.2 still BLOCKED. Next 5.4 publication synchronization only on founder instruction. Feature-name results/logo requirement, 1px gold outline and 3.6 Wantiss -> Sell Joy -> Buy Happiness preserved. No renumbering or waived dependencies. Stop here.


### 2026-12-05 — Phase 5.4 publication synchronization (implementation checkpoint)

[Technical report](docs/homepage/PHASE_5_4_PUBLICATION_SYNC.md). Private discovery foundation and Goodies publication capture SQL authored; isolated PostgreSQL validation and application pending at this checkpoint. No provider activation or source business logic change. Next 5.5 only after verification; 3.2 remains blocked. Preserve the approved UI and phase order deviation.


**Phase 5.4 installed / scoped backend verification:** migration `20261205063052_wantiss_discovery_publication_capture.sql` applied in existing Wantiss Supabase, ledger 474; exact tested SQL mirrored. Eight private RLS tables, three source publication triggers, five internal functions. Initial one product and one merchant ref plus one scope queued; zero candidates, adapters disabled. Both 13-case PostgreSQL CI suites, live rollback/role-denial verifier and scoped Consumer/Admin CI passed. Existing broader Expo Doctor failure remains; actual live moderation transaction and worker processing/update/deletion/eligibility/retrieval not certified or enabled. See [report](docs/homepage/PHASE_5_4_PUBLICATION_SYNC.md). Phase 5 addressed 4/17 (23.5%); next 5.5 only on founder instruction, 3.2 remains blocked; no release, payment or UI change.


### Phase 5.5 — Update synchronization (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_5_UPDATE_SYNC.md). Candidate SQL, tests and worker protocol prepared, validation/application pending. No live provider or commercial changes. Phase 3.2 stays blocked.


**Phase 5.5 installed / scoped backend verification:** migration `20261205064313_wantiss_discovery_update_sync.sql` applied to existing Wantiss Supabase; ledger 475, exact tested SQL mirrored. Product/store/activation/business update invalidation; 14 private functions, 4 discovery triggers; 8 RLS tables, no client grants. Bounded worker claim/retry/current-source CAS and merchant-scope keyset expansion installed, no production worker or provider activation. Both PostgreSQL suites passed 13 previous +17 new +3 concurrency checks each; live rollback verifier and actual source revision readback passed; admin CI succeeded, consumer Home/TypeScript passed, final builds still pending observation. Zero candidates, two dirty refs and one scope; no active leases. [Report](docs/homepage/PHASE_5_5_UPDATE_SYNC.md). Phase 5 addressed 5/17 (29.4%); next 5.6 only; 3.2 blocked. No UI changes or commercial release.


### Phase 5.6 — Delisting and deletion synchronization (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_6_WITHDRAWAL_SYNC.md). Transactional withdrawal/delete hooks, scope barriers and guarded negative acknowledgement prepared; isolated validation and application pending. No provider release or source data changes. 3.2 remains blocked.


**Phase 5.6 installed / scoped backend verification:** migration `20261205070100_wantiss_discovery_withdrawal_sync.sql` applied to existing Wantiss Supabase, ledger 476, exact tested SQL mirrored. Four additional delete hooks, immediate candidate/mapping removal on direct withdrawal, merchant-scope barrier and bounded cleanup, authoritative missing/withdrawn classification and guarded negative acknowledgement. 22 private functions, 8 discovery triggers, 8 RLS tables, no client grants. Both isolated PostgreSQL suites passed 33 previous +22 new SQL +3 new cross-session checks each (58); live rollback verifier, consumer scoped CI and admin validation passed; broader Expo Doctor remains outstanding. 2 dirty refs, 1 scope, no candidates, claims or enabled providers. [Technical report](docs/homepage/PHASE_5_6_WITHDRAWAL_SYNC.md). Phase 5 addressed 6/17 (35.3%); next 5.7 only; 3.2 blocked. No live source deletions, worker activation, UI change or release.


### Phase 5.7 — Merchant eligibility (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_7_MERCHANT_ELIGIBILITY.md). Existing Goodies merchant admission authority reused, membership invalidation and time-aware restriction gate authored; isolated validation/application pending. No verified-only policy, source mutation, provider release or UI change. 3.2 remains blocked.


**Phase 5.7 installed / scoped backend verification:** migration `20261205071828_wantiss_discovery_merchant_eligibility.sql` applied to existing Wantiss Supabase; ledger 477, exact tested SQL mirrored. Existing Goodies merchant admission reused, live store/activation gate, timed owner/admin restriction checks and merchant membership invalidation. Preserve nonrestricted pending/setup/action/verified vendor admission and separate admin verified-only reactivation rule; no payout or generic business-live gate invented. 24 private functions, 9 discovery triggers, 8 RLS tables, zero client grants. Both PostgreSQL suites passed 58 previous +17 new SQL +2 time-transition checks each (77); live read-only verifier, Consumer scoped CI and Admin validation passed, existing broader Expo Doctor issue remains. No provider, candidate, live worker, source mutation or UI release. [Technical report](docs/homepage/PHASE_5_7_MERCHANT_ELIGIBILITY.md). Phase 5 addressed 7/17 (41.2%); next 5.8 only; 3.2 blocked. Future retrieval must honor restriction validity boundary.


### Phase 5.8 — Regional eligibility (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_8_REGIONAL_ELIGIBILITY.md). Source-bound Goodies region and exact market UUID guard authored; isolated validation and application pending. No provider activation, new markets, source or UI changes. 3.2 blocked.


**Phase 5.8 installed / scoped backend verification:** migration `20261205074129_wantiss_discovery_regional_eligibility.sql` applied to existing Wantiss Supabase; ledger 478, exact tested SQL mirrored. Goodies source-country agreement, canonical country codes/known aliases, listed catalogue UUID resolution, exact single candidate mapping, market-specific read/claim guard and retryable region block. Five listed markets unchanged, live product and merchant refs resolve PH only; 29 private functions, 9 discovery triggers, 8 RLS tables, zero client grants. Both PostgreSQL suites passed 77 previous +17 new SQL +1 independent-session check each (95); live read-only verifier, Consumer scoped CI and Admin validation passed, existing broader Expo Doctor failure remains. No provider, candidate, mapping, live worker, source/market mutation or UI release. [Technical report](docs/homepage/PHASE_5_8_REGIONAL_ELIGIBILITY.md). Phase 5 addressed 8/17 (47.1%); next 5.9 only; 3.2 blocked. Regional source matching is not verified delivery or release authority; future retrieval must bind server-validated selected market and recheck catalogue/source truth.


### Phase 5.9 — Availability checks (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_9_AVAILABILITY.md). Source inventory, actual store hours and scheduled availability gate prepared; isolated validation/application pending. No release or UI change; 3.2 blocked.


**Phase 5.9 installed / scoped backend verification:** migration `20261205075433_wantiss_discovery_availability.sql` applied to existing Wantiss Supabase; ledger 479, exact tested SQL mirrored. Source-backed approved/available/positive inventory and existing product restrictions, merchant stocked product requirement, actual Goodies hours predicate and persisted timezone, bounded real scheduled-slot proof, current read/positive claim gate and retryable temporary availability block. 32 private functions, 9 discovery triggers, 8 RLS tables, zero client grants. Both PostgreSQL suites passed 95 previous +18 new SQL +1 independent-session check each (114); live read-only verifier, Consumer scoped CI and Admin validation passed, existing Expo Doctor failure remains. Actual queued product/merchant scheduleRequired at 07:54:55 UTC, no candidates or enabled providers. No source inventory/orders/market mutations, worker activation or UI release. [Technical report](docs/homepage/PHASE_5_9_AVAILABILITY.md). Phase 5 addressed 9/17 (52.9%); next 5.10 only; 3.2 blocked. Future retrieval must evaluate temporal validity and checkout revalidate actual quantity/time/address; no stock hold or delivery guarantee.


### Phase 5.10 — Pricing and currency (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_10_PRICING.md). Exact USD source pricing, optional indicative FX and conditional DB coupon checks authored; isolated validation/application pending. No display currency policy or release change; 3.2 blocked.


**Phase 5.10 installed / scoped backend verification:** migration `20261205080524_wantiss_discovery_pricing.sql` applied to existing Wantiss Supabase; ledger 480, exact tested SQL mirrored. Authoritative USD minor units, exact/free base price, no merchant price fabrication, optional internal indicative direct FX and conditional DB coupon validation, current positive/read price gate and retryable invalid pricing. 37 private functions, 9 discovery triggers, 8 RLS tables, zero client grants. Both PostgreSQL suites passed 114 previous +16 new SQL +1 independent-session case each (131); live read-only verifier, Consumer scoped CI and Admin validation passed, known broader Expo Doctor failure remains. Actual queued product USD 7.50 at 08:05:46 UTC; merchant price omitted; HTG direct quote available at observation, DOP unavailable, PHP/CAD unsupported; two conditional applicable DB coupons, no automatic discount. No display policy change, payments, source/FX/coupon mutation, candidate or worker release. [Technical report](docs/homepage/PHASE_5_10_PRICING.md). Phase 5 addressed 10/17 (58.8%); next 5.11 only; 3.2 blocked. Future retrieval must revalidate source price/FX/offer expiry, customer/cart eligibility and approved display policy.


### Phase 5.11 — Feature release restrictions (candidate checkpoint)

[Technical report](docs/homepage/PHASE_5_11_FEATURE_RELEASE.md). Private discovery-only release registry and policy-bound claim/read guard authored; no approvals seeded, validation/application pending. No provider activation or UI changes; 3.2 blocked.


**Phase 5.11 installed / scoped backend verification:** migration `20261205081536_wantiss_discovery_release.sql` applied to existing Wantiss Supabase; ledger 481, exact tested SQL mirrored. Private versioned per-feature/market release policy and current pointer, explicit discover/search/media gates, exact candidate/claim policy revision, fail-closed lifecycle/operational/time/contract/market/capability conditions, immutable history and forward pointer guard. No approval or current pointer seeded; 300/300 live feature-market-capability combinations denied. 45 private functions, 11 discovery-schema triggers (9 original source +2 private policy), 10 RLS tables, zero client grants. Both PostgreSQL suites passed 131 previous +17 new SQL +1 independent-session case each (149); live read-only verifier, Consumer scoped CI and Admin validation passed, broader Expo Doctor failure remains. No source operations, UI, CMS, deployment or release change. [Technical report](docs/homepage/PHASE_5_11_FEATURE_RELEASE.md). Phase 5 addressed 11/17 (64.7%); next 5.12 only; 3.2 blocked. Future retrieval must check actual surface, context/customer eligibility, revision/expiry and source truth. Admin release governance, publisher and pilot/build enforcement still pending; no policy activation without founder approval.


### Phase 5.12–5.17 — Combined candidate checkpoint

[Technical report](docs/homepage/PHASE_5_12_17_DISCOVERY_COMPLETION.md). Secure context/feed, atomic projection, cursor and identity, indexes, bounded reconciliation and security checks authored. Isolated validation/application pending. No approvals, provider enablement, UI or source changes. 6.1 and 3.2 remain gated.


**Phase 5.12–5.17 installed / scoped backend verification:** migration `20261205083655_wantiss_discovery_feed_completion.sql` applied to existing Wantiss Supabase; ledger 482, exact tested SQL mirrored. Authenticated context/feed gateways, source-backed atomic projection, identity keyset/cursor isolation, duplicate prevention, seven indexes, bounded reconciliation/prune and health, private RLS/grants/security verification. 54 private discovery functions plus four narrow gateway functions, 11 discovery triggers, 11 RLS tables, no direct client grants on discovery schema. Both PostgreSQL suites 165/165 (149 previous +16 new); live SQL verifier and scoped Consumer/Admin CI passed; broader Expo Doctor failure remains. Initial reconciliation name collision and added fixture quoting error corrected before full successful rerun; no provider release, source mutations, app deployment or payments. [Technical report](docs/homepage/PHASE_5_12_17_DISCOVERY_COMPLETION.md). Phase 5 addressed 17/17 (100% engineering coverage, not production acceptance); next 6.1 Goodies vertical slice only; 3.2 blocked. Scheduler, production HTTP/client positive flow, media/route mapping, other adapters, representative load, operational cleanup and founder-approved release governance remain outstanding. Keep provider gates disabled until authorized acceptance.


### Phase 6.1 — Goodies integration candidate

[Technical report](docs/homepage/PHASE_6_1_GOODIES_DISCOVERY.md). Source-backed merchant/category/media and route validation, staff status, isolated verification pending. Providers remain gated; 3.2 blocked.


**Phase 6.1 resumed / installed scoped integration:** migration `20261205090509_wantiss_goodies_discovery_integration.sql` applied to existing Wantiss Supabase (ledger 484), exact SQL mirrored; prior 20261205085438 audit schedule validity preserved. Goodies source metadata, measured-media permission gate, original-route revalidation, consumer For You cards/transport, bounded paging/refresh, three shared CMS copy fields and read-only permission-checked Goodies Admin overview. Both SQL suites 173/173; Consumer scoped and Admin validation passed; live no-session/direct-access denial and five-market release gate verified. Additional startup-effect regression fixture corrected and extended; latest CI linked in [technical report](docs/homepage/PHASE_6_1_GOODIES_DISCOVERY.md). No enabled adapters, approved release, candidates, actual media dimensions or production cursor records. No payment/source mutation, application deployment, new commercial policy or unrelated UI change. Phase 6 integration coverage 1/20 implemented at gated engineering scope, 0 live discovery adapters accepted; 6.1 remains OPEN for positive controlled end-to-end/operational/media/release acceptance. 3.2 remains blocked. Do not proceed to 6.2 without authorization.

**Phase 6.1 final CI readback:** consumer repeated scoped CI 47502660453 SUCCESS; actual original startup-effect assertion in 47502660613 passed (product/merchant, withdrawal, catalogue failure, cancellation); broader validation subsequently failed at existing Expo Doctor. Edge and settlement concurrency passed; dependent Goodies local API skipped. Admin scoped validation and both SQL suites passed. Controlled positive end-to-end and operational/release acceptance still OPEN.


### Phase 5.1–5.17 — complete foundation audit and corrections (2026-12-05)

[Full audit, integration/state matrix and evidence](docs/homepage/PHASE_5_FULL_AUDIT_20261205.md) · [machine-readable verification](docs/homepage/phase5_full_audit_evidence_20261205.json).

**17/17 packages addressed (100% foundation coverage; production acceptance remains open).** Corrected source-bound canonical listing IDs, Unicode title length and nested authority expiry in both shared decoders; installed private schedule validity correction `20261205085438_wantiss_discovery_contract_and_validity_audit.sql` on the existing primary project. Restored the exact already-applied `20261205083655` migration mirror without reapplying it. Core commits: consumer `260db55`, admin `1a3a98a`; final integration merges `903bc2e` / `890c4d1`. Preserved concurrent Phase 6.1 metadata/media/routes/CMS/admin status and its `20261205090509` migration. No audit UI redesign, new explanatory text, market, dependency or commercial policy.

- [x] 5.1 Universal listing contract — canonical source identity, strict expiry and Unicode regression.
- [x] 5.2 Existing sources — 20-family admission register; four candidates, only Goodies adapter implemented.
- [x] 5.3 Shared index — private source references; owning-domain authority retained.
- [x] 5.4 Publication synchronization — source hooks, bounded claim and atomic projection.
- [x] 5.5 Update synchronization — invalidation, scope propagation and CAS.
- [x] 5.6 Delisting/deletion — immediate removal, barriers and guarded cleanup.
- [x] 5.7 Merchant eligibility — existing admission and restrictions retained.
- [x] 5.8 Regional eligibility — real source country, listed UUID and saved manual market.
- [x] 5.9 Availability — actual inventory/schedules, now with known time-boundary TTL.
- [x] 5.10 Pricing/currency — exact source USD, no invented merchant price/FX/discount.
- [x] 5.11 Release restrictions — current policy/revision; all 300 live combinations deny.
- [x] 5.12 Secure feed — current session/account/buyer/market/source gates.
- [x] 5.13 Cursors — bounded keyset, generation, expiry and session/account isolation.
- [x] 5.14 Duplicates — atomic source mapping, claim and cross-page identity.
- [x] 5.15 Indexes — seven completion indexes and representative fixture EXPLAIN.
- [x] 5.16 Reconciliation — bounded repair/prune/health; scheduler not activated.
- [x] 5.17 Security — private RLS/ACL and narrow authenticated API verified.

Observed: 184 PostgreSQL PASS groups (165 original + six audit + 13 preserved 6.1 compatibility); 34/34 primary rollback checks plus eight existing live verifier groups; actual private-schema/anonymous RPC HTTP denials; both real source entries pass the merged strict Goodies decoder and tampered IDs fail. All 64 deployed function bodies match final mirrored SQL. Consumer Home/market/auth/host 166 + startup hydration four pass; admin Home/market/editor 137 + Goodies transport six, recovery 30 and navigation four pass; vendor 22 pass. Broader admin Goodies 72 pass/two existing skips, auth 17 pass. Both TypeScript checks, scoped lint, consumer web and admin Android/iOS local exports pass. These are not installed-device, issued-customer-JWT positive flow, sustained-load or production-worker certification. Existing broader Expo Doctor/advisor warnings remain recorded in the full report.

Consumer, Tiss Admin, vendor source hooks and primary Supabase verified together; existing editor/CMS wiring preserved, no new audit screen or copy. Current committed release state remains adapters/candidates/policies/cursors/measured media zero; two dirty refs and one scope, no expired leases; audit fixtures rolled back. No source/order/payment changes, app/Edge deployment or second Supabase project/branch. Next boundary remains controlled Phase 6.1 end-to-end/media/operational/release acceptance; no automatic 6.2, and 3.2 remains blocked. Keep gates disabled until authorized acceptance. This checkpoint supersedes older Phase 5 candidate/pending statements for foundation verification only.

### 2026-12-05 — Phase 6.1 technical acceptance continuation
Expanded live closed-gate verifier passed (15/15 capability denials, 12/12 RLS tables, nine triggers and role checks); both isolated discovery workflows passed all 13 Phase 6.1 markers including vendor moderation/price re-projection, merchant restriction and deletion. Consumer scoped 227 passes and admin 221 passes, TypeScript and exports/bundles passed; broader Expo Doctor failed, local API skipped. Paired operator image-evidence utility tested 6/6 locally; actual byte retrieval blocked, no live measurements or scheduler. Positive authenticated lifecycle, worker operations, CMS and native acceptance still OPEN; release approval and test audience unresolved. No runtime UI, source, migration, policy or deployment change. **Do not begin Phase 3.2 or 6.2.** See [technical continuation report](docs/homepage/PHASE_6_1_GOODIES_DISCOVERY.md) for exact commits, CI evidence and limitations.

### 2026-12-05 — Restricted internal acceptance (Option A approved)
Prepared identical inactive private preview policy, session/source enrollment, context revocation, bounded operator worker and reconciliation candidates. Both final disposable SQL workflows passed 11 preview groups (11 invalid policy variants inside final group), seven worker groups, and 13 prior lifecycle groups both before and after candidate. Consumer scoped 229/229, admin 223/223; TypeScript and scoped exports/bundles passed; broader Expo Doctor failed and dependent local API skipped. Actual primary remains at 484 migrations and zero preview tables, enabled adapters, release pointers, candidates or measurements. No application changes, source/CMS writes, live policy, enrollment, job or deployment. Real media, designated-account authorization, installation/activation, operational worker acceptance, real authenticated journeys, CMS and native checks remain OPEN. **Phase 6.1 not complete; do not begin 3.2 or 6.2.** See [restricted acceptance runbook](docs/homepage/PHASE_6_1_RESTRICTED_ACCEPTANCE.md) and [phase report](docs/homepage/PHASE_6_1_GOODIES_DISCOVERY.md) for exact tested commits, CI and limitations.

### 2026-12-05 — Designated existing-account preflight
Founder-authorized named vendor/staff identities and PH merchant matched existing owner/admin and Goodies eligibility; one available standard product. Both designated accounts are mixed buyer/business, neither eligible under tested buyer-only policy. All five listed markets checked; 15/15 public capability denials, only PH has an eligible merchant. New paired parameterized read-only preflight passed its expected fail-closed result STOP_BUYER_ONLY_IDENTITY_REQUIRED; original live verifier passed. No credentials, real identifiers, permissions, sessions, source or live schema changes; no deployment. Actual image fetch DNS blocked. Await buyer identity or explicit server-verified dual-mode design authorization before enrollment. **6.1 open; 3.2/6.2 blocked.** See [restricted acceptance runbook](docs/homepage/PHASE_6_1_RESTRICTED_ACCEPTANCE.md).

### 2026-12-05 — Founder-approved dual-mode session boundary
Paired inactive SQL candidate adds explicitly enrolled Auth-session mode and generation, CAS switching, worker and feed/route/cursor revocation; existing roles preserved. Consumer opt-in test build (`EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW=1`) synchronizes existing mode paths before rendering; default UI unchanged. Both final isolated SQL workflows passed six dual-mode groups and earlier preview/worker/release regressions; auth CI 33/33 including 7 new tests, consumer scoped 229/229, admin 223/223, TypeScript and scoped bundles/exports passed. Broader Expo Doctor failed, local API skipped. Live preflight recognizes designated dual-mode identity but requires exact session enrollment; all 15 public capability denials passed, 484 migrations and zero preview tables, enabled adapters, release pointers, candidates or measurements. No installation, role change, enrollment, public activation or deployment. Actual opt-in device/client, media, operational workers and CMS acceptance remain open. **Phase 6.1 OPEN; 3.2/6.2 BLOCKED.** See [restricted acceptance runbook](docs/homepage/PHASE_6_1_RESTRICTED_ACCEPTANCE.md) for exact commits, evidence and installation/activation boundary.
