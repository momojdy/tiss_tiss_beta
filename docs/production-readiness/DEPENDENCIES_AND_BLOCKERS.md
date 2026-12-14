# Dependencies and blockers

## 2026-12-14 · Paired CI and archive access

| Gate | Exact revision and reproduced scope |
| --- | --- |
| Consumer Expo validation | `611a25d382f7a9b31853327e028ea5ef0162e98d` failed the combined Goodies CMS coverage step and skipped the local API job. The local coverage command passed for 1,921 fields and 34 routes. The subsequent Goodies hydration test failed when its extracted test scope could not resolve `applyAccountLanguage`. Edge Functions and settlement concurrency passed in the hosted run. Agent 4 owns the runner. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49075029268) |
| Consumer Home extraction | At the same revision, the local workflow command passed 272 of 285 cases. Five hook cases could not load `wantissLanguage`. Eight source and lock assertions flagged the updated Home, dock or Me implementation. Confirm exact approved language changes and verify host behavior with Agents 3 and 4 before revising the guards. [Home CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49075029261) |
| Admin country-entry preview | `f6b3a3d108e265c110b74eddc316f6109b4ca9a3` still fails Main homepage country-entry preview parity. Agent 5 retains implementation ownership. [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/48944031925) |
| Specialist artifacts and Page update | The shared Page redirects to sign-in in Cloud Chrome. This session exposes neither a Space nor a Pages connector. The exact four deliveries were requested together. [Intake register](AGENT_WORK_REGISTER.md) |

The same gate failures persisted on the verified picker pair, Consumer `80dadd01` and Admin `0e1697c`. Consumer purchase, Edge Functions and settlement concurrency passed. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49218501703) · [Home CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49218501843) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/49218548682)

The exact Buyer Log Out pair, Consumer `5ab233c8` and Admin `6c27010`, had the same hosted Home, Goodies and Admin parity failures. The Consumer purchase guard, Following regression, Edge Functions and settlement concurrency passed. The local API job was skipped by hosted validation. Agent 4’s separate 81 assertions and restore used its candidate infrastructure, and that process exited with a timeout. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49222372976) · [Home CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49222372972) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/49222431840)

The Buyer Login Devices pair, Consumer `bd81d212` and Admin `c6d6fa1`, reproduced the same hosted gate failures and skipped the Consumer local API job. Edge Functions and settlement concurrency completed successfully. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49223856099) · [Home CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49223856121) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/49223916108)

## 2026-12-12 · Paired CI

| Gate | Source and result |
| --- | --- |
| Consumer local API | `1dba10bc` failed the old My Activity heading check after the approved compact inbox replaced it. Consumer `d296bcc8` exposes selected tab state and verifies the owned record and return. The isolated replay passed 81 of 81, including database restore. [Hosted baseline](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48797917914) |
| Consumer Home extraction | `1dba10bc` failed 1 of 285 because the isolated test loader lacked the shared appearance hook. The corrected workflow command passed 285 locally at `685e0087`. [Hosted baseline](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48797918029) |
| Consumer purchase and locks | `1dba10bc` failed 1 of 20 at a stale guard for two approved Wishlist corrections. The corrected runner passed 20 locally at `685e0087`, checking the exact inverse patches and original hashes. [Hosted baseline](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48797917835) |
| Admin homepage country-entry preview | On the audit pair, the repeated test passed 193 of 199 cases. Agent 5 owns the preview mirrors and Agent 3 validates the actual founder-approved differences. Agent 4 owns shared test assertions. The same step failed on docs-only Admin `573bfb4`. [Exact-tip Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/48938392839) · [Hosted baseline](https://github.com/momojdy/tiss-admin/actions/runs/48724692002) |
| Exact Consumer application revision | Consumer `f612c25d996d2f734c30800cfca604efeea55635` passed hosted Expo validation, including Doctor, export and the isolated 81-case API run. The retained API report has SHA-256 `fb36e0649cc6eb418ca56c862ca587d36c508b05088551a17270d08f89dee8fb`. Home extraction, purchase, Storefront and Following also passed. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48939335440) |
| Expo SDK patch alignment | Hosted Expo validation at `86f6fffb` passed the export and reported Expo Camera, Dev Client and File System patch mismatches. Consumer `f20d7df1` updates the three packages and Dev Client’s required Launcher. A fresh lock install and Expo Doctor 1.21.9 passed 20 of 20 checks. The fresh isolated web export also passed the cart and purchase voucher walks. [Hosted baseline](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48938681375) |

The Wallet and Promotions checkpoint on Consumer `ac4f8d64` passed hosted Expo validation and all 81 isolated API cases. Admin `bfbbfdc` still fails the homepage country-entry preview parity step. [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48942069519) · [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/48942068966)

## 2026-12-09 · Programme starting checkpoint

| Boundary | Observed evidence |
| --- | --- |
| Consumer baseline | `9a5659f642879fc3a336f3479ac2b166be2b3764`. Local and fetched remote `main` matched with a clean checkout. 2,289 tracked files, 1,021 entries under `src`, and 15 workflow files. |
| Tiss Admin baseline | `c03ed8ac5353a8708dad8be4c27b097e061b7b8f`. Local and fetched remote `main` matched with a clean checkout. 553 tracked files, 247 entries under `src`, and 3 workflow files. |
| Actual navigation | Consumer `App.tsx` dispatches buyer, Business Space, and courier modes. Stayz registers React Navigation stack/tab routes. The `src/app/` instruction in Consumer `AGENTS.md` requires reconciliation with the current entry points before any architecture decision. |
| Tools | Cloud Linux, Node 24.22.3 and npm 11.19.1. Chromium is available. Android emulator, adb, iOS Simulator and Xcode were unavailable on PATH. The Docker client is installed, but the daemon socket was inaccessible with the current shell permissions. Admin includes isolated PGlite tests. |
| Supabase | Both app clients pin the same project URL. The authorized connector returned project metadata and the migration ledger through read-only calls. See [migration reconciliation](MIGRATION_AND_SCHEMA_RECONCILIATION.md). |
| Programme boundary | Development and verification are scoped to source and isolated test environments. Applying the shared migration, executing a production mutation, reactivating a pilot, or releasing a build requires the founder's explicit release authorization. |

WP-00 recorded the source baselines, tool capabilities and current CI state. WP-01 has an initial [rules register](BUSINESS_RULES_REGISTER.md) and [decision log](BUSINESS_DECISIONS_LOG.md). WP-02 has a reproducible [source census](MASTER_SCREEN_INVENTORY.md). Runtime reconciliation and per-surface audits remain open.

## Exact-revision CI findings

| ID | Baseline failure | Evidence and follow-up |
| --- | --- | --- |
| WTX-BASE-01 | Consumer Expo validation rejects the literal accessibility label `Unread` in Goodies notifications. | Reproduced by the Goodies content audit. Resolve through the existing localized label catalogue and mirrored preview, then run full source coverage. [Run 48240788114](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48240788114) |
| WTX-BASE-02 | Consumer Phase 0.8 host regression flags the changed `BottomNav.tsx` extraction hash. | Compare approved Home navigation behavior and release gates with the pre-addendum baseline before reconciling the lock. [Run 48240788225](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48240788225) |
| WTX-BASE-03 | Purchase preview design guard flags the changed `PreviewChatQuickMenu.tsx` blob. | Keep the hash guard in place pending an exact scope review and baseline evidence for the authorized Addendum 01 change. [Run 48240788308](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48240788308) |
| WTX-BASE-04 | Admin validation's Goodies preview provenance test compares the new manifest against old consumer sources. | Workflow checks out pinned consumer ref `f99c3ee009a27a97d7c11a2825415ea513ca3aea`. Verify the intended paired commit covers every manifest entry prior to updating that pin. [Run 48240790076](https://github.com/momojdy/tiss-admin/actions/runs/48240790076) |
| WTX-BASE-05 | Storefront browser workflow times out trying to tap its Loading scenario button. | Capture route, console and DOM evidence at failure before attributing it to product logic or the fixture. [Run 48240788119](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48240788119) |
| WTX-BASE-06 | Home gesture browser workflow times out waiting for `gesture-fixture-status` to mount. | Inspect the isolated fixture boot and logged page errors. The timeout alone does not establish a gesture defect. [Run 48240788130](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48240788130) |

Six of 13 push workflows on this pair failed. Seven passed, including the Goodies Android development build. A downloadable development APK is build evidence. Installed-app and signed-in cross-role visual evidence remain open.

## First verification corrections

WTX-BASE-01 is corrected in source and the Goodies CMS audit passed locally for 1,921 fields and 34 routes. The unread accessibility label uses the existing CMS lookup with its original English fallback. The paired Admin preview and source manifest were regenerated. The audit now includes the extracted Goodies Quick Menu renderer.

WTX-BASE-04 is closed. Admin's workflow pins the immutable consumer revision used by the preview manifest, and both the local Admin Goodies suite and [hosted validation](https://github.com/momojdy/tiss-admin/actions/runs/48245060369) passed.

## WP-02 follow-up verification

| ID | Result |
| --- | --- |
| WTX-BASE-01 | Goodies source coverage and the full Goodies regression suite pass locally. The historical localized candidate stays intact. The newly registered unread accessibility label appears in the explicit draft ledger for editorial review. The existing candidate verifies 8,552 locale lookups, preserves 775 Haitian Creole fields and passes the publication guard. |
| WTX-BASE-02 and WTX-BASE-03 | The Home extraction and targeted purchase design guard pass locally after comparison with the pre-addendum source and the Addendum 01 browser evidence. Only the two authorized design fingerprints changed. See WTX-DEC-0006. |
| WTX-BASE-05 | The store sheet rendered a decorative chevron glyph in the accessible name of each action. The action now exposes its existing label. The isolated storefront passed at 320, 390, and 430 pixels, including category scroll, message routing, arrival quick-add, loading, empty, error, offline, and account actions. |
| WTX-BASE-06 | The Home fixture's imports require the public Supabase environment values at browser boot. The workflow supplies the same offline values as the main web verification export. Local Chromium passed all three widths, 21 animation-anchor checks, nine remounts and the search and scrolling checks. All external browser requests were blocked. |
| WTX-BASE-07 | The broad historical `home-design-preview.test.cjs` suite still has six failures outside the passing purchase guard. The same six cases failed on a read-only source export of the exact pre-addendum commit `2cc8f24`. They cover group-buy layout, Home search and tile controls, preview network scope, seller comparison routing, and placeholder copy. Resolve against the approved design in the corresponding audits. |

New Consumer source corrections require hosted CI readback. The consumer Auth browser census also found a decorated accessible name for the Business Space registration Next control. The explicit label allows the existing role and step behavior to be tested in the exported app. [Consumer Auth evidence](screens/WTX-CONSUMER-AUTH-C-b7afa87d5047.md)

Docker was available through the approved Cloud command path. The existing Goodies test assembled 42 migrations in fresh PostgreSQL 17.6 with networking disabled. The restriction race originally failed to observe overlap before its short sleep expired. The test now holds the first transaction until PostgreSQL reports that it blocks the second. The settlement, eight Shared Bill and nine courier races then passed. The separate local GoTrue and PostgREST run passed 36 checks, including ten signed-in synthetic roles, actual Buyer login in the web export, five feature entry paths and database recovery. Its selected Goodies migration slice does not establish a full shared-backend rebuild.

## Continuation checkpoint

- The Consumer source handoff was `d1747fd4` and Tiss Admin was `74bd81e`. Clean Cloud checkouts were advanced to Consumer `23c98c9c` and Admin `5e33967`, which add Sentry setup. The corresponding Sentry source is included in the refreshed census.
- On Consumer `d1747fd4`, the [purchase guard](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48249059744), [storefront](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48249059666), and [Home gestures](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48249059660) passed. Its [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48249059754) failed at Expo Doctor and skipped its local API job.
- On Consumer `23c98c9c`, the [TypeScript and build workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48261310348) passed. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48261310549) reported two failing Goodies card-checkout tests and skipped its local API job. Those checkout failures predate this Business Space change and remain open. On Admin `5e33967`, [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/48261294211) passed.
- The Business Space correction has isolated browser verification. A native test target and real backend membership/create/retry tests are still required for complete acceptance. [Test evidence](WP02_BUSINESS_SPACE_VERIFICATION.json)

## Controlled integration · 2026-12-10

| Exact baseline | Actual failure and local verification |
| --- | --- |
| Consumer `c27a22dc` | [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48598846480) stopped at Goodies under the CMS step and skipped its dependent local API job. The saved-card fixtures now execute the actual Edge wrapper with a disabled telemetry environment and synthetic provider. The vendor Wallet fixture exercises both native and web refusal and retains its original assertion. Goodies CMS coverage checked 1,921 fields across 34 routes. All 337 Goodies tests passed locally at `8e7e1846`. |
| Consumer `c27a22dc` | [TypeScript and host checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48598846219) found legacy checkout voucher state in the wrong component and the older dock fingerprint. TypeScript, offline Expo web export, anonymous Chromium boot and the three targeted voucher, render and design tests passed. The Home extraction guard keeps the historical fingerprint for all non-icon source and validates the approved 25dp, 1.25-stroke dock icons separately. All 115 extraction tests passed. The broader standalone design suite still has seven open assertions in older preview flows. |
| Admin `ae8cc27` | [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/48482034931) failed generated Konsoliss parity. `e69a6ef` synchronizes only the approved Back label and its manifest. Generator `--check`, all 12 Konsoliss source/behavior checks and the isolated CMS and measurement suite passed locally. Admin TypeScript and 24 Auth/access checks passed with Permissions at `ee3eef6`. |

At Consumer `c65a5d5c`, [TypeScript and Expo build](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48600339720), [Home gestures](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48600343585), [purchase design guard](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48600339855) and [storefront layout](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48600339875) passed. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48600341103) cleared Goodies CMS coverage and stopped at the later cross-role reproduction step. Both fixture failures were reproduced and corrected. All 47 cross-role tests passed, including explicit assertions for the historical order fallback and the real full-week storefront form. The hosted local API job was skipped on that revision.

The equivalent local API run passed all 80 scenarios using GoTrue, PostgREST, private Storage, the two Deno-checked Edge handlers, Chromium, PostgreSQL and backup/restore. No hosted test project, production traffic, physical device or payment provider was used. Report SHA-256 `0f00ca7d29a9091c52a755c662ff785b3a96279c1970bbcabcc109e3f0c05d31` at `/workspace/.tiss-cloud/resumption-goodies-local-api.json`. [Exact Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/48600169818) passed at `ee3eef6`, including the generated preview and the isolated Konsoliss backend checks.

Consumer `bf756dda` uploads the verified browser export before Expo Doctor. The dependent API job requires the uploaded artifact ID from that exact run. `actionlint` 1.7.11 passed. Expo Doctor stays in the required validation job. Locally, it reported Expo metadata transport errors and four SDK 58 version differences (`react-native-screens`, `expo-file-system`, `expo-status-bar`, `react-native`). [Hosted follow-up](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48601419700)

The hosted `bf756dda` API job passed all 80 scenarios. The downloaded report has SHA-256 `28cbfb1709ffb703cc89fed23c756f39ede76692ea910a7961c337794ef748ea`. Consumer `validate` passed 19 of 20 Expo Doctor checks and failed only the four SDK-matching dependency versions above. The exact [Admin Customers validation](https://github.com/momojdy/tiss-admin/actions/runs/48601604987) passed at `44858a8`.

Consumer `53242393` aligns the four direct dependencies with Expo’s hosted SDK check. A clean lockfile installation passed TypeScript, isolated Chromium boot, and the Android, iOS and web JavaScript exports. The local Doctor check cleared dependency version validation. Its Expo config and React Native Directory checks still encountered metadata transport errors. The exact hosted `validate` job passed, including Expo Doctor. The clean SDK export also passed the focused Wallet browser and local backend run. [Hosted SDK validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48604325393)

At Consumer `2546238a`, TypeScript, Expo Doctor and the build passed. The [hosted local API job](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48605051313) stopped in the existing conversation notification walk when the live unread count changed the tab text between lookup and tap. The regression runner now targets the actual tab by a stable test ID while still asserting its selected route, conversation scope and return.

Consumer `43e60e27` passed all four jobs in [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48606714309) and the exact [TypeScript and Expo build](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48606714198). The local and hosted isolated API runs each passed 81 cases, including the previously failing My Activity route and the Wallet QR return. Report SHA-256 values are `66cebebf23fbef246f78b15ad9b452d3906756ac5ca07485e4d48393cc050b4c` locally and `02a8822b3d7fe1fd60be54955f3ac5c865a7dab54f7b16d7dfadd9e9be55f946` in GitHub. The SDK commit also produced a signed [ARM64 development APK](https://github.com/momojdy/tiss_tiss_beta/actions/runs/48604325240). Device installation and native runtime remain separate acceptance checks.
