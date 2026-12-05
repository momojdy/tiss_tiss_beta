# Phase 2.1–2.8 independent audit

2026-12-05 UTC. Audited consumer `81756f5` and admin `d93c403` directly on main against the original master plan, prior implementation reports and current primary Wantiss Supabase (`ycbirmgppwavorwudlrv`). Preserved the concise country selector and all approved Home visuals. No new business decision or later phase was introduced.

## 1. Delivered functionality

All eight packages are implemented at the planned foundation boundary. Scoped source, automated, database and browser checks pass after correcting the administrative write path. **8/8 implementation coverage (100%) does not certify native-device or live authenticated feed acceptance.** Production channel sources and their domain renderer remain intentionally unregistered until the discovery dependencies; real feed stays in Phase 7 and final channel business logic in Phase 13.

| Package | Observed implementation / acceptance boundary |
| --- | --- |
| 2.1 Channel selection | Seven stable IDs; actual selected state, Categories dispatch, scope isolation, disabled-channel rejection and deterministic selection fallback. Actual header component dispatch and rendered channel journeys pass. |
| 2.2 Shared contract | Versioned request/page/error/resource validation, bound channel/context/generation, bounded page/filters, duplicate and category isolation, caller-supplied entry decoder. This is a transport foundation; it does not authorize commercial entries. |
| 2.3 Independent content | Selected-only source planning and bounded cancellable read; stale A/B/A, account, market and source responses masked. Missing provider/context stays pending. No fabricated success, source fan-out or background prefetch. Live providers/server-issued context remain future dependencies. |
| 2.4 Scroll preservation | Session-memory offsets per account/effective market/channel; keyed vertical body, measurement/clamp, old activation cancellation, user drag override and unchanged mounted header/nav. Browser restored Categories 313px and For you 140px at all three gesture widths. Item anchors and real variable-height listings remain later feed work. |
| 2.5 Cache | Four-page LRU, complete initial pages only, 60-second cap and earlier server validity, wall/monotonic rollback protection, exact context/filter/source identity. Lifecycle, offline, navigation and security invalidation; active expiry and late-response tests pass. No disk/private offline authorization. |
| 2.6 Loading/errors | Explicit guarded retry/refresh, single-flight actions, typed failures, retry cooldown across revisits, conservative valid-data retention and hard-error purge. No automatic error loop. Existing 14 designs preserved; populated rendering/append and pull gesture remain later packages. |
| 2.7 Admin configuration | Global English `channel_order` in the existing private draft/publish workflow; enable/disable/reorder, at least one enabled, editable labels, exact publication readback and matching preview. Existing private publication trigger is applied and source-identical. Repaired failed-load, duplicate-write, draft-readback and stalled-request handling below. This is presentation, not entitlement or an immediate kill switch. |
| 2.8 Gestures | Shared responsive horizontal-axis arbitration, touch/termination/tap suppression, independent header/body scrolling and accessible inactive descendants. Independent Chromium touch/wheel checks pass at 320/390/430px. Installed native momentum, OS gestures and device accessibility remain unperformed. |

Existing rules retained: preferred For you fallback when enabled, otherwise first enabled; published order refresh on entry/market/foreground/active interval; last successfully read public order survives temporary CMS failure while promotional data fails closed. No supported markets, feature releases, vendor coverage, prices or permissions were invented.

### Reproduced failures and corrections

Three actual compiled-editor regressions failed before repair: (1) failed initial CMS read enabled saving and displayed “Nothing published yet”; (2) two callbacks before React committed busy state issued two draft writes; (3) a returned draft with a different channel order was accepted as saved.

- CMS readiness now remains false after failed/uncertain reads; editing, channel controls, save and publish wait for a fresh successful Reload. Unavailable state does not claim an empty CMS or an authoritative enabled-channel count. Existing layout is preserved; only concise necessary failure status changed.
- A synchronous operation gate protects save/publication, including callbacks from the prior render. No automatic mutation retry. A timed-out or unverifiable write requires Reload before another write.
- Draft readback verifies returned ID, content key, locale, draft status, valid version and every submitted field, including raw channel order, before changing the local saved baseline. Existing exact-version public publication comparison remains.
- Home editor load, save/readback, publication and public readback have ten-second bounds per operation, linked cancellation where supported, unmount cleanup and late-result suppression even if transport ignores abort. CMS asset pagination stops on abort. Shared API signal arguments are optional, preserving other editors. An acknowledged publication remains acknowledged if public verification fails; it is not automatically repeated. Native/non-cancellable signed-URL work may finish after cancellation but cannot update this editor.

Seven executable editor/request regressions now pass and run in admin CI. No consumer runtime correction was needed; its source and behaviors were independently rechecked. Both repositories contain the new rollback verification operation.

## 2. Cross-workspace integration

| Workspace | Verified status |
| --- | --- |
| Consumer / Tiss Tiss Beta | Audited active screen, header, host-owned controller/cache, scroll body, gesture hook, market/CMS invalidation and presentation. 138 Home/market/channel/auth/host tests pass; actual fixture journeys pass. |
| Tiss Admin / Content Editor | Actual private editor, preview, channel controls and shared state/copy inspected. Corrected read/write lifecycle. 106 Home/market/channel/parity/editor tests pass, including seven new regressions. Actual rendered load failure, reorder/last-channel guard, save/publish, mismatch and timeout recovery pass on phone/desktop. |
| Vendor / Business Space | Reviewed unchanged merchant/publication/coverage boundary; channel presentation writes no vendor records. Existing 22 vendor readiness regressions pass. No vendor runtime change was required or claimed. |
| Primary Supabase | Applied channel guard, trigger, grants/RLS and CMS role checks inspected; 158 transactional rollback checks pass. No schema migration or persistent backend change required. |
| Copy / state / previews | All 13 shared Phase 2 modules and channel migration match byte-for-byte. All 14 state previews and 30 state fields retained, alongside the 12 active country-selector fields. Retired location helper/button remains absent. Existing English/global configuration boundary remains; broader localization is not certified. |
| Both READMEs | Matching audit checkpoint, repairs, full numbered report, tests, commits and acceptance limits recorded. |

## 3. Regression checks and state coverage

| Check | Observed result |
| --- | --- |
| Consumer Home/market/channel/auth/host | 138 passed, 0 failed |
| Admin Home/market/channel/parity/editor | 106 passed, 0 failed; includes 7 new editor/request cases |
| Vendor readiness / consumer Konsoliss | 22 / 63 passed |
| Admin Goodies / auth | 72 passed + 2 existing skips / 17 passed |
| Full consumer and admin TypeScript | Pass |
| Configured consumer lint | Pass |
| Changed admin targeted lint via existing Expo config | 0 errors; 16 warnings (14 backend unused-variable warnings, 2 editor effect/dependency warnings); no suppressions |
| Shared source and migration parity | 13 modules + existing migration identical |
| Applied channel guard body | MD5 `b1444367cfa9beb0c23bf7a7f2b78707`, exact local/live match |
| Consumer + two-session + admin-preview browser | Four viewports pass: 390×844, 320×568, 844×390, 1280×900; zero page errors |
| Actual editor browser | 390×844 and 1280×900 pass: failed-load lock, single remaining channel, reviewed save/publication, mismatched readback, stalled-save recovery; zero page errors |
| Independent repository gesture browser script | 320/390/430px pass; header scroll 165px, carousel 244px expanded / 88px collapsed, vertical separation and offset restoration; zero page errors |
| Verification harness exports | Pass; actual components, SDK adapters and isolated HTTP fixtures |
| Full app bundle exports | Consumer web + admin Android/iOS pass; no publication/deployment |
| Primary database verification | 158 passed / 0 failed, rolled back; 127 valid channel subsets + 31 authorization/privacy/invalid/atomicity/audit checks |

Local Node was 24.22.3. Reused installed dependencies match each checked lockfile: consumer Expo 58.0.22, admin Expo 58.0.26, React Native 0.88.1 and supabase-js 2.117.2. No dependency/lockfile changed. No unobserved current-commit CI result is claimed. Earlier unrelated Services/Expo Doctor reports are not certified resolved by this scoped audit.

| Applicable state | Acceptance / limitation |
| --- | --- |
| Pending / idle / loading | Actual absent-source state stays pending; bounded reads distinguish loading/error. Existing decorative geometry and editable copy retained. |
| Ready / true empty / partial | Runtime envelope/controller/cache tests distinguish all three; partial is not reusable. Real populated entries remain unavailable until source/renderer integration. Preview samples remain non-commercial. |
| Refreshing / loading more | Explicit refresh controller and retained-valid-page transitions tested. Loading-more design is previewed; real append/pagination belongs to later feed work. |
| Offline / stale | Offline/lifecycle invalidation, expiry masks, clock rollback and conservative promo clearing tested. No private offline feed authority. |
| Recoverable errors with/without data | Retry/cooldown, expiry, no automatic retry loop and valid-only typed transient retention tested. |
| Permission denied / unavailable / disabled | Typed hard errors purge private cache; SQL denies unprivileged publication; disabled tabs excluded. Actual permissions are not inferred from a visual preview. |
| Admin submission / success / failure | Explicitly gated readiness, duplicate callbacks, exact draft/publication readback, cancellation, timeout and Reload recovery tested. Invalid/unverified writes do not become local success. |
| Responsive / accessible states | Existing 14-state designs and guards retained; actual browser gesture/editor sizes tested. Native screen-reader, OS gesture and physical-device performance acceptance are pending. |

Browser tests use fixture contexts, blocked/intercepted external services and synthetic SDK responses, not real customer/staff login or live backend mutation. SQL uses real database roles with transaction-local claims, not GoTrue sign-in. These are distinct evidence types.

The [rollback operation](../../supabase/operations/verify_phase2_channel_security.sql), mirrored in admin, exercises anonymous/customer denials including role metadata spoofing, edit-only staff draft authority without publication, draft privacy, verified Super Admin publication, nine malformed values rejected atomically, all 127 nonempty enabled subsets in reversed order, legacy absent field, single active publication and actor-bound audit rows. Original data after rollback: zero fixture users/staff/audits, zero Home versions, five listed countries and the existing one real shopping preference. No customer record, money, production content or catalogue changed.

The existing guard remains private, security invoker, empty search path, no direct anonymous/client execution, attached before published Home INSERT/UPDATE. CMS has RLS and client SELECT only; trusted existing RPCs enforce staff authority. Current security snapshot retains five pre-existing advisory groups (9 anon-definer, 306 authenticated-definer, 1 public extension, 1 password-protection, 37 private RLS-without-policy). No security setting was changed. [Supabase advisor documentation](https://supabase.com/docs/guides/database/database-linter).

## 4. Repository evidence

- Consumer audit operation: [0ebc7eb](https://github.com/momojdy/tiss_tiss_beta/commit/0ebc7eb8a333bcbb8278bd0c6fb44b0f1cb03f98).
- Admin corrections/tests/CI/operation: [5482b0e](https://github.com/momojdy/tiss-admin/commit/5482b0e61fce718d5577d4bdd61b805af813ffdb).
- [Machine-readable observed browser/test evidence](evidence/PHASE_2_FULL_AUDIT_20261205.json).
- Existing migration `20261204221459_wantiss_home_channel_publication_validation.sql` is applied and unchanged in both repos. This audit adds rollback tests, no migration or deployment.
- Canonical original phase reports remain historical package records; this audit records independent current-source findings and supersedes their claims about unguarded Home editor recovery.

## 5. Progress

**Phase 2 implementation 8/8 (100%):** 2.1 selection; 2.2 shared contract; 2.3 independent mechanism; 2.4 scroll preservation; 2.5 caching; 2.6 loading/errors; 2.7 admin enable/disable/order; 2.8 horizontal/gesture verification. Scoped source/automated/database/browser acceptance passes after repairs. Native installed-app acceptance and live authenticated provider/renderer journeys remain outstanding; overall production acceptance is not certified or assigned a misleading percentage.

## 6. Next boundary

Stop after this audit. Next numbered work is Phase 3.1 search input/keyboard, with the plan's discovery dependencies still governing real cross-feature search and feed retrieval. No unresolved business rule blocks these delivered repairs. Main only; both READMEs updated; no Phase 3 implementation, app/Edge/store deployment, new dependency, persistent Supabase mutation or live CMS publication.
