# General Favs recording re-audit — 2026-12-19

Reference: `ScreenRecording_12-19-2026 11-53-00_1.mp4`, 510×1108, 30 fps, 582 decoded frames, 19.4 seconds. Inspected timestamped frames around every visible interaction and compared current main source. This is a navigation reference; Wantiss keeps its own original preview visuals, system font sizing, color tokens and regular 400 / medium 500 weights. The reference is not a recording of the running Wantiss build.

| Time | Observable reference behavior | Wantiss source / correction |
| --- | --- | --- |
| 0–2s | Favs feed, followed shops entry, feed filters | Live feed and preview composition remain shared; real Favs directory request. Feed layout and theme unchanged. |
| 2–3.5s | Five directory tabs, expanded shop rows, horizontal product previews, visit and per-shop menu | Existing directory and published product/merchant data, actual shop/product/similar routes. |
| 3.5–4s | Status dropdown opens over dimmed list, then category dropdown | Counted server-backed inline options and a dismissible backdrop. Wantiss's actual categories and service statuses, not hardcoded reference labels. |
| 4.5–5.5s | Sort dropdown, followed time ordering | Chronological sorts wired; additional Wantiss activity/popularity orders retained. |
| 5.5–7s | All filters staged sheet; close exposes prior sort menu | Reset only changes draft; confirm applies; close/back restores previous dropdown, including a retained background dropdown. |
| 7–10s | Toggle expanded to compact while inline menu is still open, feedback toast, close dropdown | Display choice retained between tabs; transient regular-weight confirmation; dropdown remains open until dismissed. |
| 10–14s | Manage compact rows, selection indicator, batch cleanup, selected count, select all, set group, unfollow, exit management | Select-all retrieves matching followed shop IDs across pages up to the approved 100 maximum; partial state accurate; canceled/late requests discarded; cleanup exits to prior filter. Atomic live follow/group action. General groups remain special/regular (reference group chooser not opened). |
| 14–17s | Search opens independently on recent/frequent shops; keyboard opens/dismisses without closing results | Frequent real visit history, actual directory search across followed and recommended; hardware back dismisses keyboard first, directory return restores query, layout, management state, selected IDs, page and scroll, and refreshes backend. |
| 18–19.4s | Ten quick actions and unread message indicator | Existing Wantiss destination handlers: Messages, Home, Me, Cart, My orders, Recent activity, Saved, Help center, Feedback, Report; account-scoped unread count. Reference shows menu but does not tap destinations. Source route wiring verified; external routes return to existing app home behavior, not a demonstrated reference back stack. |

## Live backend validation

Applied Supabase migration `20261219040907_wantiss_general_favs_batch_limit_100`. Live function readback equals prior definition except 50 → 100. Authenticated execute remains enabled; anon and service role execute remain disabled; account actor, market validation, distinct IDs, advisory transaction lock and owner/market predicates remain unchanged. A rollback-only check accepted 100 synthetic nonmatching IDs for unspecial, rejected 101 and rejected anonymous actor. No customer rows were created or modified. No voucher, payment, merchant verified-membership, or product-trial rules changed. No production fixtures.

## Verification limits

This is a source and backend re-audit, not a native screenshot baseline or full real-account tap-through. No connected simulator/local Expo device was available. Visual fidelity of fonts, safe areas, keyboard, sheet animation and device scroll to be verified with a running Wantiss device recording. Actual shortcut destination screens and special group interactions were not opened in the reference clip. Previously measured database latency is recorded in the performance audit; this pass does not claim measured native load duration. No claim of a pixel-identical third-party design or overall checkout/store launch readiness.
