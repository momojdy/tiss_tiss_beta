# Phase 1.5 — Saved customer shopping market

2026-12-04 UTC. Founder approved: “a customer saved manual country should override physical country detection” and authorized Phase 1.5 across consumer, Tiss Admin, vendor dashboard and primary Supabase. Read the master plan's Phase 1 boundaries and verified both actual main heads, active source and live schema before implementation. Baselines: consumer `6b42c1d`, admin `37195c4`. This checkpoint supersedes the memory-only limitation recorded in Phase 1.4. Stop before the remaining Phase 1.6 synchronization work.

## Account behavior

1. Verified buyer login loads the account's explicitly saved market and the current listed catalogue. A saved manual preference takes precedence; physical-country detection is skipped when one exists. Without a preference, initialize from current physical country or listed Haïti when unavailable/unsupported. Automatic defaults are never saved. No new location prompt, tracking or stored coordinates. Detection uses only the remaining startup time budget; slow successful account reads still produce Haïti fallback when no detection time remains.
2. A saved preference that is no longer listed remains recorded as intent, but cannot become an effective market or silently turn into Haïti. The selector requires an explicit listed replacement. Failed catalogue/preference reads are not treated as “no preference”: show the retryable load failure and prevent confirmation until initialization succeeds.
3. Rolling/tapping changes only the draft. Cancel/back discards an unsaved draft. Confirm performs an account-bound upsert and verifies the returned market ID. Only then publish the effective choice and close. While saving, country interaction, Confirm and Cancel/back are disabled; duplicate and stale callbacks cannot start additional writes. External close, unmount or account change aborts the operation and ignores late UI results.
4. Failed/aborted/timed-out writes preserve the previous effective choice and keep the draft available for explicit retry. Requests are bounded to ten seconds. An interrupted response may follow a server commit, so the copy says the save could not be *confirmed*, rather than claiming nothing was written. Retrying the same choice is an idempotent upsert. No queued offline writes or success before acknowledgment.
5. Both requests explicitly bind the verified user UUID, in addition to database ownership policies. The existing login epoch scopes memory; logout/new login/account switch cannot expose the earlier account's selection. The App host passes verified identity, asynchronous confirmation and retry through the existing Home route. No new route or separate screen.

The preference is a browsing market, separate from account country, language, currency, current physical location, feature-specific delivery addresses, vendor location and commercial eligibility. It neither releases a market/feature nor changes orders, checkout or delivery coverage. Existing listed markets remain exactly HT/DO/PH/US/CA.

## Shared database

Applied additive migration `20261204192250_wantiss_customer_shopping_preference.sql` once to existing primary project `ycbirmgppwavorwudlrv`. An empty migration was generated with pinned Supabase CLI 3.5.0, then the file was aligned to the actual MCP-applied migration-history version. Identical SQL is committed in both repositories; do not replay it. No application/Edge deployment.

`public.wantiss_shopping_preferences`: one row per authenticated account, market UUID referencing the existing catalogue, server-owned update timestamp, account deletion cascade and catalogue-reference index. Separate table avoids overloading `user_settings.region` or changing existing account/vendor preference writers. RLS is enabled with own-account SELECT and own-account/listed-market INSERT/UPDATE checks. Only necessary SELECT and column-level INSERT/UPDATE privileges are granted. No anonymous access, client DELETE/TRUNCATE, other-account management or client timestamp writes. The private timestamp trigger is security invoker with a pinned empty search path and revoked direct execution; no new security-definer endpoint.

Twelve live SQL authorization checks passed inside a rolled-back transaction with synthetic accounts: own upsert/update/readback; cross-account read isolation; rejected cross-account upsert; owner reassignment; forged timestamps; truncate; delete; nonexistent market; retained readable delisted intent; rejected unlisted-market write; anonymous read; anonymous write. Recheck after rollback confirmed zero preference rows, zero synthetic test accounts, the original five listed countries, RLS enabled and three policies. These are database-role tests, not a real shopper/staff login.

Security advisors after migration report the existing five groups (private-table no-policy INFO; public extension; anon/authenticated security-definer exposure elsewhere; leaked-password protection). None identifies the new preference table or timestamp function. No unrelated grants or security settings were changed.

## Consumer, editor and vendor coordination

- Consumer: new bounded preference adapter, revised login precedence, asynchronous confirmation, account isolation, startup retry and save failure UI. Existing selector dimensions, translucency, centered wheel, pink band, navigation and homepage outside the necessary wiring are retained.
- Tiss Admin: identical selector/state/connected-wrapper source (apart from the existing client import), identical Home copy contract and migration. Home content editor exposes `market_saving`, `market_save_error`, `market_preference_error`, `market_retry`, alongside existing selector copy. Actual shared selector previews cover Saving, Save failure and Preference load failure/retry. Saving specimen uses the current catalogue and closes after two seconds to avoid trapping staff behind disabled Cancel; no customer writer is imported. Existing live pin preview remains local, without staff GPS or customer-preference writes. Existing country manager and its authorization are preserved. Renamed the editor's existing non-Hook `useDefaultImage` helper to `applyDefaultImage` to remove the Hooks naming lint error without changing behavior.
- Vendor/Business Space: inspected its existing language/settings writes and merchant address/coverage authority. No vendor runtime or data changes are needed: its existing settings writers cannot overwrite the separate shopping-preference table. Buyer/vendor/courier admission remains unchanged; vendor-only login does not initialize shopping location. Vendor regression and auth admission checks passed.
- Scope: all new Phase 1.5 states are represented in the Home content editor. This does not certify unrelated whole-app Content editor coverage; the wider generic/placeholder screen inventory remains open in the prior Phase 1.4 follow-up report. No CMS draft publication, new country listing or market/feature activation.

## Verification

| Check | Result |
| --- | --- |
| Consumer full TypeScript | Pass |
| Admin full TypeScript | Pass |
| Consumer configured Home/market/persistence/auth-routing/Goodies-host/entry suites | 80 passed |
| Admin market/parity/editor suites | 37 passed |
| Vendor readiness regression | 22 passed |
| Admin existing Goodies suite | 72 passed, 2 existing skips |
| Admin existing auth suite | 17 passed |
| Configured consumer lint | Pass |
| Targeted consumer persistence/selector/wrapper/login lint | 0 errors, 5 warnings |
| Targeted admin selector/wrapper/editor/persistence-preview lint | 0 errors, 5 warnings |
| New database authorization checks | 12 passed, transaction rolled back |
| Actual-component isolated Expo web export | Pass |
| Chromium 390×844 / 320×568 / 844×390 / 1280×900 | All passed; zero page errors |

Hook/transport/state tests exercise saved preference precedence, no automatic writes, vendor-only initialization guard, explicit save/readback, ownership filters, malformed/failed requests, bounded abort/timeout, duplicate taps, pending-save dismissal guard, cancelled/stale responses, delisted intent, account switching and retry. Existing source fingerprints were refreshed only for authorized market/Home wiring changes; untouched Home source and gesture checks remain enforced. The persistence test suite is included in consumer CI; admin preview/state checks are included in its existing market suites.

The browser harness mounts the actual consumer login hook, Supabase adapter, connected selector and actual admin persistence preview against intercepted fixture HTTP. It checks saved initial country, failed Confirm (old effective choice retained), successful retry, next login scope restoration, cancelled draft without a write, separate account state, load failure/retry, disabled saving controls, visible error actions and all admin persistence specimens. It makes no real backend request or real account write. It verifies actual React/SDK wiring and rendering, while live SQL separately verifies ownership and validation. It is not proof of a real signed-in native journey or GPS/gesture/accessibility acceptance.

**Phase 1.5 implemented and verified within these limits.** Saved preferences reload at login as explicitly requested. Remaining 1.6 work includes broader simultaneous-device/live-session synchronization and lifecycle refresh behavior; no realtime subscription or conflict policy was invented. Market-dependent content eligibility (1.7), new permission prompts (1.8) and further admin operations remain separate packages. No dependency added to either application, no deployment, and no real preferences or test accounts left by verification.
