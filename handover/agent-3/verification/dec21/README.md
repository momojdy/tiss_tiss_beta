# December 21 visual verification

Consumer application source `69f6dca7619da29ec8eced244a0f33c7f905564e`. Admin main `94f24651a2ec8d7a4d58a9ebaa3cc5f706c567f2`. The refreshed Consumer includes the Android, Browse and Stayz changes after audited `8d9d140d6a6c14c66d6921d5ac008c7b5b14b3fb`. Consumer publishing base `931bba8c9a4e7755a509d6bc37472bffbc379d83` has the same app and test source. The Expo 58.1.4 replay used the locked dependencies. [Build results](builds.log)

## Pending vertical integration

| Patch | Current disposition | Mounted browser readback |
| --- | --- | --- |
| 0032 Flyz | Applies with the original file contexts | [Airport picker and retry](flyz.log) |
| 0033 Woulib | Applies with the original file contexts | [Offer and independent palette](woulib.log) |
| 0034 Gatherz | Applies with the original file contexts | [Explore, Map inset and manual dark](gatherz.log) |
| 0035 Prezo | Applies with the original file contexts | [Dock, profile switch and filters](prezo.log) |
| 0036 Arts & Lits | Applies with the original file contexts | [Search, Display options and detail return](arts-lits.log) |
| 0037 Arts & Lits | Existing native accessibility exclusion matches the audited source. The Web inert and ARIA layer remains pending | [One accessible Search during the animated spill](arts-lits.log) |
| 0038 Main appearance | Existing fixture still omits the React context initializer | [21 focused appearance and entry checks](vertical-source-tests.log) |
| 0039 Frenzies | The compact dock and practice roles remain pending across all three source files | [Compact dock and virtual-credit practice](frenzies.log) |

Six verticals were replayed in the normal mounted Buyer app at 320 × 740 with French account settings. The same source stack passed TypeScript and an offline Expo web export. Browser harnesses now select the carousel within its container because Main also exposes a distinct feature directory. The sign-in fixture recognizes the approved localized strings after reload. The existing PNGs and stable ID mappings are in [the previous evidence register](../next-visual/README.md). Patches 0010–0012 and 0016–0021 still apply. The new Stayz location and results implementation makes 0013 require individual reconciliation. Current legacy guard and component changes in 0022 and 0025–0028 and 0031 require content review before application. Agent 2 retains controlled source integration. GitHub readback establishes artifact availability. Agent 2’s recorded retrieval and integration are pending.

## Android preview phone alerts

[Patch 0040](../../patches/0040-phone-alert-status-recovery.patch) covers the Android preview status read. The original view left the existing switch absent after an unsuccessful status response. The candidate provides a loading message, an accessible unavailable state and a read-only retry. It uses existing translations for all five locales. The permission, registration, confirmation and delivery handlers are outside the patch.

The isolated component fixture exercised denied platform and channel conditions, resolved failures, rejected requests and a successful second status read. The three existing permission and delivery mock tests also passed. This was a source and component check. The authority remains the Android Notifications screen and its existing device permission flow. [Original](phone-before.log) · [Candidate](phone-candidate.log) · [Reproduction](../../scripts/README.md#december-21-phone-alerts)

## General and protected surfaces

The actual Search and Shopping Guide components passed 23 browser scenarios at each of 320, 390 and 430 CSS pixels, with six representative routes including compact Browse, New arrivals, Content and category-specific guide layouts. The mounted checkout component also passed three widths, including the read-only catalogue review state and mocked wallet callback. The browser runners used local synthetic data and intercepted external traffic. [Search results](general-search.json) · [Checkout results](general-checkout.log)

| File | Stable surface | Capture |
| --- | --- | --- |
| [Browse 320](general-browse-320.png) | `WTX-GENERAL-SEARCH-C-f77a669ad762` | Three-column Browse, 320 × 844 |
| [Shopping Guide 390](shopping-guide-390.png) | `WTX-GENERAL-SEARCH-C-794ada231116` to `WTX-GENERAL-SEARCH-C-f77a669ad762` | Catalogue-linked guide preview, 390 × 844 |
| [Checkout 430](general-checkout-430.png) | `WTX-MARKETPLACE-C-3c974edaa3c8` and `WTX-CART-CHECKOUT-PANELS-C-2fd6eb24e342` | Synthetic detail and amount state, 430 × 844 |

PNG metadata is Chromium 156 on Linux, Playwright, DPR 1, touch-sized web viewports, synthetic English fixture and light palette. Checkout used reduced motion. These were isolated functional component hosts. Favs source checks covered the original media and shop-card contracts. The tracked Wishlist address and Business Tools source still matches the most recent relevant integration commits `2f074744` and `9cca6847`; reuse Agent 2’s [address](../../../agent-2/evidence/dec18-wishlist-address.json) and [Business Tools](../../../agent-2/evidence/dec18-business-overview-counts.json) mounted results. [Creator Works and discussion](../../../agent-2/evidence/dec17-member-creator-accessibility.json) remain reusable browser evidence.

[Patch 0041](../../patches/0041-general-visual-source-assertions.patch) restores the exact earlier storefront through the existing approved reverse-edits helper, asserts the documented category-scoped Browse pagination and clearing Browse focus on tab changes, and recognizes the latest exact Android/Browse rejection label. It retains the original source hashes and negative mutation probes. The focused General and Android group passed 79 of 79. The Home protection group passed 199 of 199, and the scoped purchase guard passed 21 of 21. It changes only tests. Agent 2 owns consolidation of the design lock and visual evidence registers. [Baseline failures](baseline-failures.log) · [Focused group](current-source-candidate.log) · [Exact Home protection](home-protected-candidate.log) · [Purchase guard](purchase-lock.log)

## Installed acceptance

The workspace inventory contained Expo Go 58.0.6 and historical AOSP Android 35 images. There was no Consumer or Admin application APK or IPA in the workspace. The local emulator reported KVM unavailable and no usable connected target. The ADB daemon could not start in this executor because its authentication directory under the read-only user home was unavailable, including with the two supported SDK-path probes. Linux lacks an iOS simulator. Expo connector calls reached the billing-period request limit. The existing Android preview build record `215f6339-854a-43fd-bb0a-315e2664b3ed` and APK verification workflow run `50531613786` are historical evidence. The app’s preview profile uses live services. A current compatible test build and isolated fixture target are still needed.

Agent 4 should record the exact build revision, package, runtime fingerprint and test device before the installed run. Priority installed checks remain safe areas, software keyboard, back and gestures, modal stacking, dark-mode independence, text scaling, reduced motion and five account locales. Compare original founder references when the exact files can be recovered. The shared release gate remains open. The handover-only main commits use GitHub’s CI-skip marker because pushes otherwise start the Android OTA workflow.

## Glowz profile switch follow-up

[Patch 0042](../../patches/0042-glowz-profile-switch-accessibility.patch) supplies checked and disabled state on the existing Glowz switch row. Chromium originally exposed the locked Booking and payment setting as enabled and omitted checked state on both it and Dark mode. The patch makes the existing locked row programmatically disabled and exposes checked state to the browser. The appearance still reopens in manual dark after reload while Main preserves its earlier setting. The browser verified the original light and dark text colors. The changes stay within `src/components/glowz/GlowzToggleRow.tsx`. Agent 1’s separately reserved App and storage patch passed its apply check alongside 0042. [Baseline](glowz-before.log) · [French](glowz-fr-dark.log) · [English](glowz-en-light.log) · [Haitian Creole](glowz-ht-light.log) · [Spanish](glowz-es-dark.log) · [Simplified Chinese](glowz-zh-Hans-dark.log)

The source is Consumer `d0eea3da5058631c0db95a92eea8b8a7d3f400e9` plus 0042. The synthetic capture is Glowz Profile `WTX-GLOWZ-TABS-C-b0bd30b76e94` and switch interaction `WTX-GLOWZ-C-63bfa0fa90c0`, Playwright Chromium 156 on Linux, 320 × 740, DPR 1, reduced motion, French account, Main dark and manual Glowz dark. The English feature copy is the existing Glowz source. TypeScript, scoped lint and normal Expo web export passed. Agent 2 retains controlled integration. [Profile settings PNG](glowz-profile-fr-main-dark.png) · [Build results](glowz-build.log)

Admin advanced to `db87063cdf11f66d3a90b94c74aa237b2c3df12a`. The focused catalogue review language, Account Studio, Shopping Guide and category artwork source tests passed eight of eight. This increment contains no new Admin render. [Admin results](admin-focused.log)

## Habita, Services, Rideza, Bidz and Konsoliss

Existing 0017–0021 applied and replayed together at Consumer `e3dc849b3d4590b22994e90f8121510ffb13946e`. Chromium at 320 × 740 with French account settings passed Habita’s Saved and inquiries overlays, Services filter focus and offline recovery, Rideza search and quick-menu focus, Bidz compact dock and guarded Browse, and Konsoliss calculator labels and keyboard return. TypeScript and 48 focused source checks passed. Reuse the exact screen and interaction mappings in [the vertical register](../next-visual/README.md). Source integration remains with Agent 2. [Habita](secondary-habita.log) · [Services](secondary-services.log) · [Rideza](secondary-rideza.log) · [Bidz](secondary-bidz.log) · [Konsoliss](secondary-konsoliss.log) · [48 checks](secondary-source.log)

## Stayz Results recovery and current Favs display control

[Patch 0043](../../patches/0043-stayz-current-results-recovery.patch) replaces 0013 on Consumer `a3c2f17a0d6762de04cfd5f8c8c5affbebe7ef55`. The latest location query and 50 km empty-state copy remain intact. The Results failure uses the existing retry copy and an accessible alert. The synthetic Browser fixture kept the listing error active until the customer selected Retry because current Stayz can read listings before Results mounts. English light at 390 × 844 and French dark at 320 × 740 passed recovery, three synthetic published results, exclusion of unavailable fixtures, property return and empty catalogue. The captured light screen is `WTX-STAYZ-STACK-C-b660f67d0aa6`, Playwright Chromium 156 on Linux, DPR 1 and reduced motion. [Baseline](stayz-recovery-current-before.log) · [English](stayz-recovery-en-light.log) · [French](stayz-recovery-fr-dark.log) · [Error PNG](stayz-inventory-error.png)

On the same Consumer base, the owner-approved Favs update at `2caed05f` retained the three dots and the “Display options” accessibility name. The isolated actual preview Favs fixture verified the 5, 7 and 10 pixel dots, keyboard opening and dismissal at 320, 390 and 430 pixels. The PNG is preview Favs in an English synthetic fixture, Chromium 156, 320 × 844, DPR 1 and reduced motion. The live feed variant passed source comparison. The protected Home, current Favs and Stayz suite passed 215 checks with 0041 and 0043. Admin stayed at `db87063cdf11f66d3a90b94c74aa237b2c3df12a`. [Favs browser results](favs-options.log) · [Favs PNG](favs-options-320.png) · [215 checks](stayz-latest-lock.log) · [Build records](followup-builds.log)
