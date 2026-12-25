# Agent 4 QA and CI

December 17, 2026. Canonical repository handover for WP-06, WP-07, and Agent 4's verification scope in WP-05, WP-35 and WP-36. [Exact source revisions](BASE_REVISIONS.txt) · [Run receipts and remaining CI failures](VERIFICATION_DEC17.md) · [Commands](REPRODUCE.md)

## December 25 verification

Issue #39 approves hybrid ownership for Glowz and Gatherz. The shared catalogues, operator v1, Glowz overlap and Gatherz allocation candidates passed isolated checks. Agent 5's four mounted candidate drafts match the shared IDs. Authoritative approval and wired role switches remain open. Goodies verified guest contributions, Shared Bill, full Help Pay, own-driver assignment, Wallet cancellation and card error recovery. Integrated Admin order, moderation, translation and Stayz booking receipts passed their mounted checks. Installed QA awaits an authorized ARM64 target and isolated development build. [Hybrid and transactional increment](dec25-hybrid/README.md) · [Stable-ID evidence](dec25-hybrid/evidence/acceptance-report.json)

Expo SDK 58 passed Doctor 20/20, TypeScript and runtime checks on the landed lock. Hosted Expo and 82 isolated API cases passed at `ee87d7ea`. Agent 3's Home diagnostic candidate passed 304/304 and awaits integration. General's separate protected-surface drift remains with Agents 2 and 3. Mounted checkout reconciled three pickup and three single-host group orders against the existing catalogue. The voice metadata guard passed in isolation. Android and iOS bundle exports passed. The fresh ARM64 APK build failed in Gradle and installed acceptance still needs an authorized device. [Patches, exact revisions and commands](dec25/README.md) · [Stable-ID results](dec25/evidence/acceptance-report.json)

## December 24 evening acceptance

Consumer `2fda364` and Admin `52ef0ec`. Actual isolated Auth, PostgREST and PostgreSQL passed 36 Goodies cases. Buyer, Business Space and Admin mounted the same nine orders, including three completed through the merchant queue and three through the courier screen in the same replay. Stayz 0054/0066/0067 verified in isolation. Admin Sticker 0050 is integrated and passed eight focused checks. Consumer 0046 and 0051, the additional voice policy and installed-device flows remain open. Agent 2 retains source integration. [Evening receipts and commands](dec24-evening/README.md)

## December 24 lifecycle checkpoint

Twelve mounted Goodies Builder records passed. Paired Stayz withdrawal and merchant reopening passed on current source. The unchanged Close regression reproduced on main and passed with Agent 5 patch 0046. Mounted voice denial and retry passed. The development APK is verified and native testing needs an authorized ARM64 Android or iOS target. Agent 2 retains integration of the Stayz, Sticker and backend candidates. [Run receipts and reproduction](dec24/README.md) · [Stable-ID report](dec24/evidence/stable-id-report.json)

## December 21 acceptance checkpoint

The current packet includes 14 Goodies Builder checks, 18 scheduling/shared-cart/recovery checks, a mounted Stayz Buyer test tied to the existing nine-ID catalogue, and independent merchant, Wallet, inbox, General and schema verification. Native execution is still blocked by the device and simulator prerequisites. Agent 2 retains the shared CI and application reservations. [Reproduction and exact evidence](dec21/README.md) · [Acceptance report](dec21/evidence/stable-id-report.json)

## Next QA checkpoint

Agent 4 independently verified Agent 3’s one-line Skin Archive repair on Consumer `5d3acf4`. The failing revision reproduced with exit 2. The candidate passed TypeScript, Expo web export, Home 289/289, Goodies 338/338 and cross-role 47/47. Refreshed Admin passed. Agent 2 retains source integration. The complete current 81-case API replay awaits sufficient Docker capacity or the post-integration Actions job. [Current receipts](NEXT_CHECKPOINT.md)

General passed 15 client and fixture checks plus both isolated SQL rollback and role suites. Stayz passed eight client tests and the isolated nine-property cross-role suite. The patched Chromium export passed Buyer and Business Space Auth and the Goodies and Stayz smoke checks. Stable IDs cover Goodies and Stayz with separate source, client transport, database and native evidence. Full WP-05 schema comparison, current private Realtime and installed-device acceptance remain open. [Feature manifest](manifests/feature-acceptance-next.json)

## Delivery and integration

Agent 2 recorded receipt of all 30 manifest files in the first package at `3b12c4a4`. Verify subsequent delivery files with `sha256sum -c SHA256SUMS` from this directory. Agent 2 owns shared code and migration integration. Agent 4 owns the isolated QA harness and verification. Record retrieval, the integration commit and the executed rerun separately. [Agent 2 receipt](../agent-2/AGENT_HANDOVER.md)

- Apply [patch 0001](patches/0001-qa-infrastructure-and-language.patch), [patch 0002](patches/0002-cms-process-group-shutdown.patch) and [patch 0003](patches/0003-dec17-home-and-settings-harness.patch) sequentially in an isolated Consumer copy. They deliver the stable-ID reporter, nine Goodies fixtures, language harnesses, offline Stripe tests, and CMS process cleanup. The December 14 runner passed all 81 local API assertions and exited 0. Use the pinned Buyer export for that historical receipt. [Historical full run](history/full-exit-fixed.log)
- Agent 2 integrated the QA infrastructure, CMS shutdown, paired catalogue pin and test dependencies at `1b90551`. Patches 0004–0006 preserve the earlier candidates. On Consumer `15039ebe`, CMS checked 1,918 fields and 34 routes and Goodies passed 338 assertions. [Agent 2 integration](../agent-2/evidence/dec17-qa-integration.log) · [Independent rerun](evidence/consumer-goodies-integrated.log)
- Agent 2 integrated the managed-copy fixture and Wallet Activity cursor at `ef71614`. Cross-role passed 47/47 and the Wallet client suite passed 4/4, both exit 0. Hosted financial concurrency, Edge checks and current Admin validation passed. [Cross-role](evidence/cross-role-integrated.log) · [Wallet](evidence/wallet-activity-integrated.log) · [Admin](https://github.com/momojdy/tiss-admin/actions/runs/50001300306)
- Agent 2’s `5275477` supersedes patch 0009 and verifies the Wallet receiving QR through the current navigation. Agent 2 integrated the Expo SDK dependency alignment at `0bc7403`. The complete hosted Expo workflow passed, including Doctor, web export, Edge Functions, settlement concurrency and all 81 isolated API scenarios with restore. [Hosted API receipt](evidence/hosted-0bc7403-api.log) · [Hosted Expo](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50003709291)

## Verification and outstanding gates

- Isolated Wallet lifecycle, cursor and Member/Creator tests passed. The integrated Gift, Creator and Connections upgrade regression rerun passed 9/9. Mounted Chromium verified Cash In, Spotlight, both remittance providers and Utility schedule and privacy behavior. The [recovered nine-order receipt](history/consumer-fulfillment.json) and the new [placeholder register delta](manifests/placeholder-register.delta.json) are ready for Agent 2's register. [Wallet by screen and interaction ID](evidence/wallet-stable-id-report.json) · [Member fixture manifest](manifests/member-creator-fixtures.json)
- The combined canonical WP-05 suite exited 0 at 19/19 after Agent 2 integrated the payment guard. Full 526-version comparison and current cross-device private Realtime verification remain open. The mounted Wallet transfer test verified a single scoped request under rapid duplicate confirmation. Its result action lacks a button role on web. Native Android and iOS require compatible installed builds and device access. Consumer Home and purchase locks remain with Agents 2 and 3. [Canonical rerun](evidence/wp05-canonical-integrated-dec17.log) · [Transfer](evidence/wallet-transfer-confirmation.log)
