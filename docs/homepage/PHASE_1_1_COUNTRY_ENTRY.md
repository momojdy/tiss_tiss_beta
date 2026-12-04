# Phase 1.1 — Country-only marketplace entry

Date: 2026-12-05 (Asia/Manila). Founder decision: “I approve Option A: country-only marketplace selection. Continue Phase 1.1 only.” This resolves selector granularity, NOT the list of supported countries, default market, market persistence or feature-release approvals. No new country approved for commerce. Follow [Phase 0.6 context architecture](PHASE_0_6_SHARED_DATA_ARCHITECTURE.md), [0.7 release policy](PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md), [0.8 refactor](PHASE_0_8_COMPONENT_REFACTOR.md), NAV-01 and the permanent cross-workspace working rule. Stop before 1.2.

## Coordinated implementation

| Surface | Verified change or no-change disposition |
| --- | --- |
| Consumer | [1da5f5e](https://github.com/momojdy/tiss_tiss_beta/commit/1da5f5efb3c178e7ea20665b0f278178a7c96c0d): existing MainTabSelector location Pressable receives a required onLocationPress callback and accessibility label/role; original 26dp icon, magenta, padding and header layout preserved. Root owns local boolean and opens MarketEntryNotice as a Modal, without changing App.tsx route or unmounting Home. Close and native onRequestClose reset local state; no confirm/select button or fictional market data. |
| Tiss Admin | [3d765a4](https://github.com/momojdy/tiss-admin/commit/3d765a48b2e67f00ed530844d6fee9154bb61124): same MarketEntryNotice blob 8e49a345ec6828fc872f1f5b14c15f720316e5d8; interactive HomePagePreview pin invokes local entry, edit mode disables it and clears open state. Existing preview icon/style unchanged. No CMS key, permission, staff configuration or market publishing added. New CI parity test compares against paired consumer checkout. |
| Vendor dashboard / Business Space | Rechecked BusinessSpaceScreen and BusinessSpaceShared existing business country, city, address and service coverage. These are merchant-owned/source-domain data; changing customer market must not change them. No runtime edit needed for NAV-01; future market eligibility integration in 1.7/1.9 with source-domain approval, not independent vendor release. |
| Shared backend | Existing SettingsDetailScreen region/currency persistence and phase 0.6/0.7 live audit show account region is not approved shopping market authority. No database access or new API needed for local opening/closing; no SQL, migration, policy, location permission, address write, default country, FX, deployment or release change. |

The entry body truthfully says “Country selection is not available yet.” This is an intentionally bounded unavailable response, not a mocked selector or production-ready market feature. Phase 1.2 replaces the body with the approved country-only selector UI; 1.3 supplies approved backend markets, 1.4 confirmation, 1.5 persistence, 1.6 sessions, 1.7 eligibility, 1.8 unsupported cases/permissions, 1.9 admin policy. No assumption on default country or supported set. New modal uses ordinary React Native Modal and original accent; original header appearance is not redesigned. Admin mirrors the local interaction rather than running consumer transactions.

## Actual checks

- Exact source round-trip of modified consumer header and root (subtract only new callback, accessibility, state/import/modal). Existing 0.8 snapshot checks retained for other modules; updated intentional changed files and new module fingerprint. Shared consumer/admin notice exact blob equality verified after commits.
- Executed 6 mocked open/repeat/close transitions from actual source; passed. Static checks for close/back callback, unchanged pin dimensions, admin edit isolation and absence of DB/storage/GPS access passed. Tests do not replace native interaction or screenshots.
- [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47391169899), as observed at documentation checkpoint: main homepage extraction and host regressions SUCCESS; Konsoliss tests SUCCESS; full TypeScript SUCCESS; web export SUCCESS. [Broader Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47391169757) also triggered by main commit; not certified here.
- [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47391191267): paired entry parity SUCCESS; TypeScript SUCCESS; Goodies permissions/CMS/settlement tests SUCCESS; Android bundle SUCCESS; iOS bundle SUCCESS. Other jobs may still run; inspect linked runs for eventual results. CI build artifacts are not deployments.
- Prior unrelated Expo Doctor patch mismatches and Services browser regex from 0.8 remain out of scope. No physical iOS/Android before/after screenshots, actual authenticated Home modal touch/Android Back or native accessibility checks; global challenge overlay potential interference remains tracked from 0.5. No claim of full visual/native acceptance. No real payment or production data writes. Work exclusively on main.

## Stop boundary

Phase 1.1 entry wiring implemented in both repositories; native acceptance and any incomplete CI steps remain open. Country-only decision recorded. Phase 1.2 actual selector not implemented. Next: ask founder for any outstanding selector/product decision when starting 1.2; no market list invented.
