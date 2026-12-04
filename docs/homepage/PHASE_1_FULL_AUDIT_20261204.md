# Phase 1.1–1.9 full foundation audit

2026-12-04 UTC. Requested: audit the entire completed Phase 1 and correct verified gaps, preserve UI, work only on main, coordinate consumer, Tiss Admin, vendor/Business Space and primary Supabase, update both READMEs, and do not deploy. Reviewed the original master plan and recorded decisions. Initial main heads were consumer `93e8183`, admin `d2856cb`; concurrent later-phase work was preserved and relevant checks repeated against consumer baseline `4a0ae59` and admin `ce33118`. During final synchronization, the further Home-state restoration through consumer `5774a82` / admin `50e8706` was inspected and merged without dropping either correction. Both TypeScript checks and the affected suites were repeated (consumer 114, admin 74); the browser harness was rebuilt and the consumer/two-session/admin-preview journeys repeated against the combined sources.

> Founder follow-up: the optional location action, helper/result text and six location specimens described in this historical audit were subsequently removed by consumer `c51d56f` / admin `f8b5c7f`. The automatic country context and saved-manual precedence remain; permission/unsupported/unavailable cases silently resolve through existing rules rather than an optional action in the selector. Both READMEs record the replacement UI contract and updated 121-consumer / 82-admin / 20-rendered-case evidence. Native acceptance remains pending. No Supabase or vendor mutation was needed. The package checklist below records the original audit, with this follow-up taking precedence on selector copy/action availability.

## 1. Delivered functionality and findings

All nine implementation packages are present. The automated/database/rendered checks below pass after four corrections. This is **9/9 implementation coverage (100%) and scoped automated acceptance**, not certification of unperformed native-device or real authenticated multi-device journeys.

| Package | Audit result / approved behavior |
| --- | --- |
| 1.1 Location icon | Existing accessible Home pin opens the mounted selector. Close, Cancel and native-back handler are wired; no Home remount required. Actual rendered pin/confirmation journey and host regressions pass. |
| 1.2 Selector | Country-only granularity is the recorded founder-approved revision to the original country/region wording. Listed rows, loading/error/empty/unavailable states, centered rolling, translucent card and pink selection remain shared with admin. No invented region/city list. |
| 1.3 Backend markets | Catalogue is Supabase-owned, ordered, bounded to 250 entries and listed-only for authenticated consumer reads. Exactly HT, DO, PH, US, CA remain live. Anonymous reads/direct mutations are denied. Corrected Unicode name-length validation to match the server/admin 100-code-point contract. |
| 1.4 Draft and confirmation | Rolling/tapping updates draft only; explicit Confirm commits, Cancel/back discards unsaved intent, in-flight save blocks duplicate confirmation. Unknown/stale callbacks and closed generations cannot commit. Existing selected-state accessibility and wheel guards retained. |
| 1.5 Persistence | Explicit account UUID, owner RLS, listed-market validation and acknowledged readback. Saved manual preference wins over physical location; automatic defaults are not stored. Cross-account reads/writes and owner reassignment are rejected. Failures retain prior effective choice and allow retry. |
| 1.6 Session synchronization | Latest successful account save wins through foreground-only five-second reconciliation and foreground refresh. Bounded reads, stalled-transport recovery, startup-error retry, stale-response masking and save/account guards remain verified. This is eventual polling, not instantaneous push. |
| 1.7 Eligible Home presentation | Verified the approved editorial targeting boundary, including database publication validation and matching admin preview. User already explicitly kept the real listing feed in Phase 7; no real product/offer/fulfillment authority is claimed here. Ineligible slots retain later-phase neutral presentation without showing sample commercial claims. |
| 1.8 Location/unsupported countries | Login uses existing foreground consent only and never prompts automatically. Optional Use current country action may request foreground permission; denied/unsupported/unavailable/cancelled results preserve manual choice. A listed match changes draft only and still needs Confirm. No shopping-location background tracking, stored coordinates, IP lookup or staff GPS. |
| 1.9 Admin controls | Active, verified Super Admin plus existing publish authority can add, rename, list/unlist and reorder by reviewed swap. IDs/country codes stay immutable; stale expected snapshots are rejected and real changes audited. Corrected readback recovery, request deadlines and long-label layout. Other staff receive listed-only view. |

The fallback remains current physical country when listed, otherwise listed Haïti; a saved manual preference has precedence. A delisted saved preference is retained as intent but is not an effective market. The selector proposes listed Haïti as draft only, following the recorded founder correction; only explicit successful confirmation replaces saved intent. If Haïti is unlisted, no alternate country/ID is invented. Account region, physical location, shopping market, delivery destination, language, currency and vendor coverage remain separate.

### Corrections made

1. **Admin readback recovery:** reproduced an acknowledged edit followed by another admin's change. The UI correctly detected the mismatch but Reload retained obsolete expected-result refs, permanently disabling management. Explicit Reload now releases those markers, clears stale administrative rows and requires a fresh authoritative read before management is available. An acknowledged addition that has already been unlisted can recover the same way without another write. Reload during a pending mutation is guarded.
2. **Admin request deadlines:** add/edit RPCs lacked a bound and could leave the manager busy indefinitely; administrative reads relied solely on transport honoring abort. All three operations now have a ten-second bound, propagate AbortSignal, reject cancelled work before transport and ignore late results. Component unmount cancels pending mutations. There is no automatic write retry or false success after an uncertain response. Listed-catalogue readback refreshes the parent Home editor's market controls.
3. **Unicode contract consistency:** the server/admin permit 100 Unicode code points but the consumer used UTF-16 string length. A server-valid name containing astral characters could invalidate the whole consumer catalogue. The identical consumer/admin catalogue adapters now count code points. The live rollback test verifies the same server limit and immutable market identity.
4. **Reachable controls with valid long names:** a 100-character label placed Manage at x=764.7px in a 390px viewport. Long names now wrap within existing list rows, keeping codes/actions reachable. Normal colors, spacing, typography, card design and consumer selector geometry remain unchanged. Actual maximum-length ASCII and Unicode cases pass at four widths.

## 2. Cross-workspace integration

| Workspace | Verified disposition |
| --- | --- |
| Consumer / Tiss Tiss Beta | Pin, selector, draft/confirm/cancel, account persistence, default precedence, owner/epoch isolation, foreground reconciliation and market-targeted presentation reviewed and tested. Only the catalogue Unicode contract changed in this audit. Later Home/channel work preserved. |
| Tiss Admin | Reviewed actual manager, full/listed catalogue paths, explicit review, optimistic concurrency, readback, parent refresh and Content Editor/preview integration. Corrected recovery/deadlines/layout and added CI regressions. |
| Vendor / Business Space | Existing merchant address/country/coverage and language/settings writers remain separate. No vendor runtime or data change required. Verified buyer/vendor/courier admission regressions and 22 vendor readiness tests. No order, delivery or price mutation. |
| Supabase primary | Existing `ycbirmgppwavorwudlrv` only. Table grants/RLS and deployed function bodies inspected; 44 role/data/CRUD checks plus 12 publication checks pass in rollback-only transactions. All eight deployed Phase 1 function bodies match their migration source. No database migration or persistent server change needed in this audit. |
| Content Editor / copy | Shared selector/copy/state contracts and mirrored migrations remain equal. Home includes selection, loading/error/empty/unavailable, save/error/retry and six simulated location states, current-market preview and actual market-management controls. Simulated preview writes no shopper preference and requests no staff GPS. Existing English authoring/localization scope preserved; full app translation/editor coverage is not asserted. |
| Both READMEs | Updated with the same decisions, audit results, corrections, evidence, full checklist and acceptance limits. |

### Applicable state coverage and acceptance

| State / surface | Implementation and evidence / limit |
| --- | --- |
| Initial / loading / refreshing | Consumer catalogue/preference startup and admin listed/full reads have explicit pending states; stale account/market responses cannot become effective. Source/hook regressions and rendered reload journeys pass. |
| Ready / selection / draft | Listed countries, current choice and independent draft are rendered; pin, rolling/tapping, confirmation and dismissal are covered by shared selector/controller tests and actual browser pin/confirmation. Native gesture/back acceptance remains pending. |
| True empty / unavailable | Empty listed catalogue, missing listed Haïti and delisted saved intent remain distinct from ready selectable data. No invented market is committed. Controller/catalogue/preview regressions cover these cases; real listing-feed empty states belong to Phase 7. |
| Partial | A malformed catalogue rejects the atomic response rather than expose a partly trusted market list. Divergent listed versus administrative readback blocks dependent mutations until recovery. Validation and recovery regressions pass. |
| Offline / recoverable error | Failed/bounded reads and failed saves show an error/retry or reload path; they do not report successful emptiness or confirmation. Rendered failed-save retry, administrative mismatch/reload and stalled-RPC recovery pass. A separate network-status banner is not asserted. |
| Permission denied / unsupported / disabled | Location consent denial/unavailable/unsupported results preserve prior intent; simulated Content Editor location states and adapter tests cover them. Staff authority is enforced in SQL, read-only controls and disabled management; 44 rollback role/data tests pass. Native OS permission dialogs were not executed. |
| Submission / success / failure | Explicit review, single-flight confirmation, acknowledged readback, save failure and uncertain administration responses are covered. No automatic write retry; reload recovers fresh authority. Actual browser CRUD, timeout, mismatch and two-session preference journeys pass. |
| Pagination / loading more | Not applicable to this bounded, atomic country catalogue (maximum 250). Admin Show all expands the fetched list; it is not server pagination. Product-feed pagination belongs to Phase 7. |
| Vendor / commercial content | Shopping preference does not modify vendor geography, orders or delivery coverage. Vendor regression suite passes. Live campaign/product states and real commercial feed acceptance are not fabricated by these country-selector fixtures. |
| Content Editor / visual acceptance | Existing shared selector/state previews remain connected and do not write a customer preference. Four browser viewports cover consumer/editor/manager journeys; eight maximum-name cases validate accessible control reachability. Full native accessibility, GPS and source-matched device acceptance remain pending. |

## 3. Verification

| Check | Observed result |
| --- | --- |
| Consumer full TypeScript | Pass |
| Admin full TypeScript | Pass |
| Consumer Home/market/channel-contract/auth-admission/host suites | 114 passed, 0 failed |
| Admin market/preview/parity/request/recovery/channel-contract suites | 74 passed, 0 failed |
| Vendor readiness | 22 passed |
| Admin existing Goodies | 72 passed, 2 existing skips |
| Admin existing auth | 17 passed |
| Configured consumer lint | Pass |
| Changed consumer catalogue / admin catalogue adapters lint | 0 errors, 0 warnings |
| Admin manager targeted lint | 0 errors; 27 warnings, same count/rules as baseline (refs/effect rules); no suppression or bypass |
| Native-source Expo web verification export | Pass |
| Consumer + two-session synchronization + admin preview journeys | Four viewports pass, zero page errors |
| Actual admin manager CRUD/recovery/timeout journeys | Four viewports pass, zero page errors |
| Maximum 100-character ASCII and Unicode labels | Eight rendered cases pass; Manage reachable and original name loads intact |
| Live Phase 1 ownership/role/CRUD/security cases | 44 passed, rolled back |
| Live Home publication validation cases | 12 passed, rolled back |
| Applied function-source comparison | 8/8 bodies match migration source exactly |

Rendered viewports: 390×844, 320×568, 844×390, 1280×900. The browser harness mounts actual React components and SDK adapters against intercepted fixture HTTP. It checks pin/confirmation/save failure/retry, two independent active sessions, background pause/foreground reconciliation, market-targeted content/preview isolation, administrative rename/unlist/reorder/relist/add/readback, conflicting admin change, explicit reload, stalled mutation deadline and long-name controls. It does not log into real customer/staff accounts or mutate the real backend. Browser evidence does not substitute for native OS/gesture acceptance.

The reproducible [full Phase 1 SQL audit](../../supabase/operations/verify_phase1_market_security.sql), identical in both repositories, tests anonymous denial, buyer reads, metadata spoof rejection, direct/private-helper restrictions, latest own preference writes, cross-account isolation, ownership/timestamp/delete/truncate restrictions, ordinary staff with publish-manage permission, unverified/suspended/expired/pending Super Admin denial, active verified Super Admin read/add/update, duplicate/invalid reference/name errors, Unicode labels, stale edit rejection, order swaps, listing changes, saved-intent retention, relisting and actor-bound audit entries. These are database-role tests using transaction-local claims, not proof of signed-in device authentication.

The existing [publication script](../../supabase/operations/verify_home_market_publication.sql) was rerun: malformed/unknown/duplicate/over-limit scopes, invalid payloads and delisted targets reject publication; valid listed/empty scopes and unrelated CMS keys remain valid. No publisher permissions changed.

After rollback: zero synthetic users, staff rows, customer preferences or audit entries; the original five names/codes/order/listing flags and the existing single real customer preference remain. Live `wantiss.home` still has zero versions; no genuine campaign was published for this audit. No real payment, production fixture, market listing or vendor data change. Security advisors retain the same five pre-existing groups and no finding names the Phase 1 market/preference/publication objects. Wider existing advisories remain outside this repair.

### Native acceptance boundary

No local adb/emulator/KVM or existing Expo simulator session was available. The latest available iOS development-simulator artifact is from 2026-11-21, before current permission/configuration changes, so it was not treated as a current native acceptance build. No metered build/session was started. The Expo Simulators skill states “EAS service - costs apply”; its usage-budget tool requires user-approved limits. A fresh source-matched native build and device/simulator access are required to close native OS permission prompts, native wheel/back/accessibility/performance and real signed-in multi-device acceptance. Physical GPS behavior is not established by browser fixtures. No claim of full release readiness or 100% native acceptance.

## 4. Repository evidence

- Consumer correction: [719004d](https://github.com/momojdy/tiss_tiss_beta/commit/719004d304f0d49b69f349d29c3b7518e75f6fd6).
- Admin correction: [9c4d468](https://github.com/momojdy/tiss-admin/commit/9c4d4683cbcc809445966a62444ecf959081cd7b).
- New request/recovery tests are included in existing admin CI. Existing consumer catalogue suite includes Unicode regression; only its changed catalogue fingerprint was refreshed.
- Five existing Phase 1 migrations remain applied/mirrored: `20261204182451`, `20261204190104`, `20261204192250`, `20261204202458`, `20261204202608`. This audit adds a rollback verification script, not another migration.
- Checks above are observed local/database/browser results for the audited source. No unobserved current-commit CI success is claimed or replaced with earlier CI runs.

## 5. Progress

Phase 1: **9/9 implemented (100%)**. All nine packages have scoped source/automated/database/rendered evidence recorded in the numbered table above. Full native acceptance is **pending, not certified**; an overall production-acceptance percentage is not asserted. Phase 1.7 retains the founder-confirmed real-feed-in-Phase-7 boundary. Country-only granularity, saved preference precedence, Haïti fallback and latest-successful-save conflict policy are recorded decisions, not questions to reopen.

## 6. Stopping boundary

Full Phase 1 code/database/browser audit and necessary corrections are complete within these limits. Preserve concurrent later-phase work; do not start another numbered package as part of this audit. No unresolved product/business rule blocks the delivered fixes. Closing native acceptance needs the separate current-build/device or metered-resource prerequisite above. Main only, both READMEs updated, no app/Edge/store deployment, no new application dependency, no live customer or catalogue mutation outside rolled-back tests.
