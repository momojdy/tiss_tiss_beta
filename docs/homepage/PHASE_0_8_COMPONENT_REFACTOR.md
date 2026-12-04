# Phase 0.8 — Active homepage component refactor and regression evidence

Date: 2026-12-05 (Asia/Manila). Baseline [34821df](https://github.com/momojdy/tiss_tiss_beta/commit/34821df11711f49e91d6e26a771d86afcfa7cb21); original active Home blob 54095046694a908bad8b5eaa968a763e7ee5776f. Implementation [a089fdb](https://github.com/momojdy/tiss_tiss_beta/commit/a089fdb01a64ea4fdf165b7c708c5e7adb6371d2); Habita test-path correction [43cb766](https://github.com/momojdy/tiss_tiss_beta/commit/43cb766c65459832b39be79626148882604bd75a). All actual branch commits on main; no new branch. Scope is behavior-preserving component extraction only, not implementation of Phase 1 or release of the super-app.

## 1. Design boundary and structure

Read [0.4 reuse](PHASE_0_4_REUSE_AUDIT.md), [0.5 navigation](PHASE_0_5_NAVIGATION_INVENTORY.md), [0.6 data architecture](PHASE_0_6_SHARED_DATA_ARCHITECTURE.md) and [0.7 release architecture](PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md). The governing constraints are original appearance, existing behavior, NAV-01–55/G-01–24 and unchanged host entry/route props. Do not prematurely implement the planned shared API, market preference, release registry, real feed, promotion claim or navigation-state restoration. The original inactive mainMainHomePage is untouched. Existing inert controls, commercial-looking fixtures, known demo overlays, notification/return defects and unavailable features are NOT production-ready; retained only for refactor parity pending their designated packages. No new fake data introduced.

The old file contained 49 compressed lines; the active root is now 57 lines with 12 extracted modules. Line count is not a completeness or quality metric; some original expressions remain compressed to minimize semantic risk. Source boundaries:

| File under src/screens/Main | Responsibility | Next relevant work |
| --- | --- | --- |
| mainHomeScreen.tsx | Root composition, original HomeScreen props, shared Animated.Value and vertical scroll lock, original shortcut dispatch | 1–4, 7–9, 17 |
| home/HomeContentContext.ts | One shared React context and existing useHome reader | 1/2/18 |
| home/homeConstants.ts | Existing palette, system fonts, easing, geometry, asset base, random helper and icon type | preserve unless authorized |
| home/homeStyles.ts | Original StyleSheet.create object; one shared style source | preserve unless authorized |
| home/MainTabSelector.tsx | Location icon and six channels, Categories | 1/2/13 |
| home/SearchBar.tsx | Search text and slogan animation, scanner and camera icons | 3 |
| home/MainDragCarousel.tsx | Existing CategoryItem, 20 labels/assets, animated layout, PanResponder, indicator | 4/9/15 |
| home/TeaserRow.tsx | Existing Featured/Flash rotation and fading; TeaserCard/FadeSwap | 10/11 |
| home/CyclingText.tsx | Existing shared two-layer text animation | 12/16 |
| home/MainPromoBanner.tsx | Voucher/three banners/announcement | 12 |
| home/MainPromoPopup.tsx | Existing animation, AsyncStorage eight-hour dismissal | 16 |
| home/HomeFeed.tsx | Existing six rectangles, unchanged width formula and subtree; width passed from root | 5–8/13 |
| home/BottomNav.tsx | Existing five buttons, Supabase unread query/subscription, pulse | 17 |

Import graph: root -> context, named section components and existing useHomeContent; sections -> shared constants/styles/context; banner/popup -> CyclingText; bottom nav -> same existing Supabase client; feed -> shared color. No circular dependency introduced, no new library/SDK/node/package lock changes, no new UI framework, no additional native View wrapper for feed. Same context provider and hook lifecycle. Styles and assets unchanged, no admin preview redesign. Host App.tsx exact blob unchanged; useHomeContent and wantissHomeContent exact blobs unchanged. No navigation, CMS, SQL, Edge, storage, payment, provider, account permission or feature release modification. No EAS update, store submission, hosting or full app deployment. CI builds/exports are validation artifacts only.

## 2. Direct extraction and behavior evidence

- Source fetched from pinned baseline. 34 original declarations (lines 15–47 and stylesheet line 49) accounted for. Every relocated declaration round-tripped to the original after removing inserted whitespace/added export; original stylesheet round-trip matched exactly. Original root line 48 reconstructed exactly by substituting extracted feed JSX and width/masonry declarations back. All original colors, style keys/values, spacing, icon names/URIs, copy, timers and literal expressions retained. Component-level whitespace introduced only for organization; no deliberate visual change. Does not prove physical pixel parity.
- All 39 relative import references resolved against repository tree; original host import verified; all 13 source-file fingerprints matched readback. No dependency cycle in the new local module graph. Verified actual diff contains root and 12 modules, regression test, one existing CI step and one Habita test-path change only (plus this documentation and README).
- Executed baseline vs extracted shortcut dispatch in JS with mock callbacks: 21 labels (20 tiles and unknown) x 3 callback configurations = 63 comparisons passed. Four development-only callback omissions, six missing destinations including More, all connected routes preserved. No new actions.
- Executed baseline vs extracted PanResponder callbacks with mocked animated progress, lock state and settle: 6 starting progress values x 7 drag/release/termination scenarios = 42 comparisons passed. Preserved capture thresholds, clamp, direction, velocity and midpoint, lock/unlock and termination. Does not measure real responder arbitration or native frames.
- New [tests/main-home-refactor.test.cjs](../../tests/main-home-refactor.test.cjs) verifies 13 extraction snapshots, relative imports/host, callback cases, gesture cases, TypeScript parse and transpile. Snapshot intended as Phase 0.8 baseline; future authorized functionality changes should update/replace affected snapshots deliberately, not disable assertions wholesale. Existing validation workflow adds this and auth-routing, Goodies host-menu and entry-intent tests. No production action triggered by tests.
- Initial Habita CI failure was a test still reading the stylesheet from old root path. Corrected only its read path to home/homeStyles.ts; all original assertions retained, HabitaHomeScreen exact blob unchanged. No Habita feature changes.

## 3. Actual GitHub Actions results

Initial implementation commit a089fdb:

| Validation | Observed result | Evidence |
| --- | --- | --- |
| Main homepage + auth/host/entry regressions | PASS: 25 tests, 0 fail, 0 skipped; includes actual TS/TSX parse/transpile and 63/42 scenario loops | [TypeScript and Expo build checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387435866) |
| Konsoliss suite | PASS: 15+17+22+3+6 = 63 tests, 0 failures | same run |
| Full application TypeScript | PASS | same run, validate job 145231446922 |
| Expo web bundle export | PASS; 2258 bundled modules | same run |
| Goodies CMS/acceptance content, source/cross-role, client secrets, migration versions, configured lint, TS | PASS | [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387436178), validate 145231452532 |
| Expo web export + Chrome application mount smoke | PASS; browser boot, not Home screenshot comparison | same run |
| Existing isolated synthetic settlement and Edge type/refund tests | PASS | same run, jobs 145231451927 and 145231452377; no production payments |
| Expo Doctor | FAIL 19/20; expected patch versions expo-file-system ~58.0.16 found 58.0.15, expo-location ~58.0.24 found 58.0.23, expo-task-manager ~58.0.15 found 58.0.14 | exact same failure confirmed in pre-refactor [Expo validation baseline](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47385108376), job 145223254241; package.json/lock unchanged; no upgrade in 0.8 |
| Goodies local-api downstream job | SKIPPED due to above failed validate dependency | initial Expo validation |
| Bidz homepage validation | PASS | [run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387436158) |
| Rideza source, TS, isolated web export and viewport/interaction smoke | PASS | [run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387435802) |
| Services pure model, TS and isolated export | PASS; browser harness FAIL invalid regex in scripts/check-services-browser.cjs:22 | [run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387436103); script blob unchanged from baseline, independent source issue, not repaired outside scope |
| Habita initial source tests | FAIL one outdated file-path assertion, corrected in 43cb766 | [initial run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387435935) |

Reruns on test-only correction 43cb766: Habita source/pure-model tests and full TypeScript check PASS; native export smoke SUCCESS ([run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387866919)); main regression/host, Konsoliss, TypeScript PASS; web export workflow SUCCESS ([run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387866854)); broader Expo validation FAILURE ([run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47387866849)). Exact observations at documentation time, not guarantees about later status. Docs-only push may trigger existing nondeployment CI again. No manual release workflow triggered.

## 4. Limitations and outstanding checks

Actual signed-in before/after screenshots on physical iOS and Android were not captured; no native interactive Home gesture, frame-by-frame animation, accessibility, offline/remote image loading or real account transition comparison. Static and compiler checks plus mocked callbacks and web boot give strong structural confidence, not pixel-for-pixel device certification. Local sandbox lacked repository network access; no new billed simulator/build session or live database access initiated. Full device visual comparison remains final acceptance gate. Retain original UI and unresolved behavior until explicitly requested. No security remediation, source catalog activation or new data functionality in this phase. Existing Expo Doctor patch mismatch, Services browser regex, missing Universal Activity migration, demo challenge overlay, feature release/merchant activation privilege gaps and host navigation issues remain open in appropriate packages. No production readiness or deployment approval implied.

## 5. Completion boundary

Phase 0.8 structural refactor and relevant source/compiler/CI checks completed with stated limitations; all eight Foundation packages are now audited/specified/refactored, NOT overall app release readiness. Next package 1.1 (connect existing location icon), only after founder instruction. Do not proceed into market selection/permissions/backend or Phase 1 during 0.8.
