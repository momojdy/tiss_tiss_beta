# December 24 evening acceptance

| Role | Exact tested revision |
| --- | --- |
| Consumer main | `2fda364655e7eeb8cbe06faba36cba0e6beadb0f` |
| Admin main | `52ef0ecd16cb8113d57ad92cd8522d95ca8c570e` |

The request named Consumer `5f376d6eeb35022782ffd0e4803ac1f530391d91`. The refresh added General Group Buy browse and the merchant campaign draft surface. At publication, Consumer `df19e907e88be546282128f5bec6fc9b90a645e5` also had a General-only migration and report. The Goodies, Stayz, Sticker and voice app sources and package locks matched the tested pair. Only this Agent 4 directory is reserved. Agent 2 retains shared application and SQL integration.

## Integrated and pending

Admin 0050 landed in `a1281fb373c0f5c06f3f24e63dac4a3000635554` and reverse-applies on the exact Admin main. Eight focused Sticker checks passed, including failed publish recovery, browser-picker scope and isolation after staff change. Admin typecheck passed. Consumer main passed 28 focused messaging, voice and General browse source/contract checks, plus configured lint and TypeScript. The tracked main code includes the recent voice playback and attachment changes. The additional restrictive voice policy remains a candidate.

| Item | Evidence and disposition |
| --- | --- |
| Agent 1 merchant, preview resend and voice SQL | Candidate-only receipts remain applicable. The tracked main does not contain these candidates. Rerun only after Agent 2 records the integrated migrations and dependency revisions. |
| Glowz account isolation | Client-storage candidate only. The integrated creator marker is absent from refreshed main. The prior synthetic tests remain scoped to storage. |
| Stayz 0046 | [Failed main](../dec24/evidence/stayz-0046-baseline.log) and [passed candidate](../dec24/evidence/stayz-0046-candidate.log) retained. Current main still lacks 0046. After integration, enable both `WANTISS_STAYZ_VERIFY_DRAFT_EDIT=1` and `WANTISS_STAYZ_VERIFY_RESUBMISSION=1` with the paired runner. |
| Sticker 0051 | Consumer correction still pending. Full pack geometry, Recent/Favorites, hidden items, old-message retention and Business Space sending remain paired acceptance gates. |
| Booking deadlines and Stayz authority | Require Agent 2's integrated adapter and lock/deadline revisions. Cancellation and payout await approved policies. |

[Consumer focused tests](evidence/consumer-main.log) · [Integrated Admin Sticker tests](evidence/admin-sticker-main.log) · [Patch checks](evidence/integration-gates.log)

## Goodies QA

A fresh 36-case run used actual local Auth, PostgREST and PostgreSQL. The nine existing catalogue IDs reconciled across Buyer, Business Space, Admin and database readbacks. The operational API assertions include exact checkout and SKU, assigned courier and owner permissions, pickup and delivery transitions, cancellation refunds, Shared Bill, payment retry and moderation. The same nine exact order UUIDs were read by the actual mounted Buyer, Business Space and Admin apps within one disposable run. The repeat fixed the Buyer Orders locator and added the scoped Business Space membership projection to the local fixture. Business Space accepted, prepared, marked ready and completed all three pickup orders via the mounted response queue. The assigned courier accepted, picked up and delivered all three platform-courier orders on the mounted screen. An unrelated courier could not see the first offer. Buyer, Business Space and Admin then read the same IDs from that run. No app code changed. [Reproduction, scope and receipts](GOODIES-REPLAY.md)

## Stayz revised candidates

The cumulative 0054/0066/0067 series applied to a disposable copy of the tested Consumer main. No shared application source was committed. The combined Stayz source regressions passed 10 cases, including rejected and archived filter behavior and clearing state on scope change.

Chromium ran the actual Business Space feature components with Agent 5's already recorded synthetic responses from the isolated database. Patch 0066 independently passed selected property/month occupancy, busy hours on a day without a full-night block, a confirmed empty result and stale-workspace response isolation. Patch 0067 passed malformed-page retry, wrong booking and property rejection, exact booking `00000000-0000-4000-8000-000000000952` against Garden Studio `10500000-0000-4000-8000-000000000001`, two pages of 52 rows, the verbatim timestamp cursor, retry and tenant-switch protection. Both browser receipts recorded zero writes. This run reuses the nine-property fixture and does not add a live-calendar, booking mutation or Admin workflow claim.

[Availability receipt](evidence/stayz-availability-mounted.log) · [Booking receipt](evidence/stayz-bookings-mounted.log) · [Source checks](evidence/stayz-filters-source.log)

Reproduce using Agent 5's existing [availability](../../agent-5/dec24/STAYZ-MERCHANT-AVAILABILITY.md) and [booking](../../agent-5/dec24/STAYZ-MERCHANT-BOOKINGS.md) runners. Apply 0054, 0066 and 0067 with `git apply --check` first in an isolated Consumer copy. Use the pinned archived synthetic files for the browser replay and Node 24 plus Chromium. Use the exact Agent 1 routine-input digests and authorized protected copy for any new SQL replay.

## Consumer Home integration guard

A focused rerun of `node --test tests/main-home-refactor.test.cjs` passed 163 of 164 on the pinned main. It reproduced the hosted failure. The restoration test successfully rejected a deliberately unauthorized change to `PreviewProductScreen.tsx` and returned the new Group Buy diagnostic. The test still expects one of the earlier messages. Agent 3's staged test-only patch adds the exact new message. Agent 2 should integrate and rerun it before marking the Home step green. [Local failure](evidence/home-integration-guard.log) · [Hosted run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51610925541) · [Agent 3 patch](../../agent-3/verification/dec24-evening/group-browse-rejection-label.patch)

Agent 2 should record the exact integration revisions and update census IDs for the Stayz booking cursor, conflict/retry fields and shared voice controls when those changes land. The [acceptance report](evidence/stable-id-report.json) keeps candidate evidence separate from current passes.

## Native handoff

ADB 37.0.3 listed zero authorized devices. The Linux executor is x86_64 with no accessible KVM and no Xcode simulator. Artifact `17464450699` remains build evidence for debug app `com.wantiss.app.development`, ARM64, min API 24, target API 36. The artifact has no bundled app JS and updates are disabled. No Android or iOS flows executed.

The smallest device requirement is one already-available ARM64 Android test device at API 24+ with authorized ADB and USB debugging. Mount Metro for the exact development artifact source, bind it locally, and use USB reverse to reach it. Sign-in needs an isolated fixture with a test-only backend transport and disposable user. Consumer currently pins its backend URL, so the isolated runner must prove that it uses the test Auth and REST fixtures before credentials are entered. Agent 2 must confirm the device, exact Android API, Metro and isolated backend setup before the existing Maestro flow runs. Managed-device costs require founder approval. [Preflight](evidence/native-target.log) · [APK metadata](../dec24/evidence/android-artifact.json)

## Next verticals

Retain the accepted internal overlap, revocation and terminal-capacity checks. Glowz and Gatherz currently permit synthetic demo and isolated internal tests. A workspace or approved provider/organizer identity is still required before accepting real scheduling or ticket lifecycle writes. [Prior internal evidence](../dec24/evidence/vertical-preconditions.log)
