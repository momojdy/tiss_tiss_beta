# Dependencies and blockers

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

WTX-BASE-04 is corrected by pinning Admin's workflow to the same immutable consumer revision used by the updated preview manifest. The local Admin Goodies suite passed against the paired source. Remote CI outcomes for these corrections still require readback. WTX-BASE-02, 03, 05 and 06 remain open.
