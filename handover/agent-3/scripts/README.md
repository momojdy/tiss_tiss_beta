# Reproduce the mounted browser checks

Use the recorded Consumer source in an isolated checkout and install its pinned dependencies with `npm ci --legacy-peer-deps`. Copy this handover directory into the checkout if you are reproducing an earlier source revision. Apply the numbered candidates with `git apply --check` before `git apply`. Patch 0001 allows the pinned Consumer source to compile. Patch 0002 is independent.

Install Playwright 1.66 with Chromium in a temporary tool directory and point `NODE_PATH` at its node_modules. Alternatively set `CHROMIUM` to an installed Chromium executable. All fixture routes are attached before navigation. The scripts intercept the app's configured backend and abort external traffic. The publishable value below is deliberately synthetic.

```sh
env -u EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW CI=1 EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 SENTRY_DISABLE_AUTO_UPLOAD=true \
  EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co \
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_visual_fixture_only \
  node_modules/.bin/expo export --platform web --output-dir /tmp/wantiss-agent3-export
VISUAL_CASE=guide VISUAL_MODE=light node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-guide-light
VISUAL_CASE=guide VISUAL_MODE=dark node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-guide-dark
EXPECT_CASHIN_ARIA=1 VISUAL_CASE=wallet VISUAL_MODE=light node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-wallet-light
EXPECT_CASHIN_ARIA=1 VISUAL_CASE=wallet VISUAL_MODE=dark node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-wallet-dark
MEMBER_CASE=sizes node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-member
MEMBER_CASE=moments VISUAL_MODE=light node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-light
MEMBER_CASE=moments VISUAL_MODE=dark node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-dark
MEMBER_CASE=moments MOMENTS_ACCESS=restricted node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-restricted
```

For the Moments baseline, export the checkout before patch 0004 and set `EXPECT_WEB_VIDEO_MISSING=1` on the permitted runner. The bundled fixture is a generated one-second test clip and the test intercepts storage. Run TypeScript and configured lint from Consumer. These are browser runs with synthetic data. Native build, original-recording, hosted CMS and real backend acceptance remain separate.

## Integrated Admin Home and Wallet managed copy

Export the paired Admin main with the same fixture configuration used for Consumer. The Admin checkout also needs the Expo-compatible web renderer dependencies. To supply the public category art, copy `../fixtures/admin-art-manifest.json` from this directory to a local art folder as `manifest.json`. Download each listed name from `https://raw.githubusercontent.com/momojdy/tiss_icons_assets/<revision>/<encoded-name>`. The script verifies the files it serves against the manifest. All CMS and staff requests remain intercepted.

```sh
ADMIN_TEST_REVISION="$(git -C "$ADMIN_ROOT" rev-parse HEAD)" \
  node handover/agent-3/scripts/admin-home-visual.cjs "$ADMIN_EXPORT" /tmp/wantiss-admin-home "$ART_FOLDER"
node handover/agent-3/scripts/copy-bindings.cjs "$ADMIN_ROOT"
for ui_locale in en ht fr es zh-Hans; do
  for wallet_theme in light dark; do
    VISUAL_CASE=managed-copy VISUAL_LOCALE="$ui_locale" VISUAL_MODE="$wallet_theme" \
      node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export "/tmp/wantiss-copy-$ui_locale-$wallet_theme"
  done
done
```

Set `ADMIN_CASE=guards` on the Admin runner to replay the mounted Finance and Requests states instead of the carousel.

The copy-binding scanner exits 1 when either repository lacks a referenced literal ID or source string. Dynamic labels require the separate runtime run. Apply the paired Agent 5 catalogue candidates to the isolated checkouts and rerun the same matrix with `VISUAL_CASE=paired-copy` to exercise mounted localized labels, SpotlightGuide and the Utility review using synthetic CMS responses.


## Mounted commerce guard follow-up

Make a Consumer export with `EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW=1` and the same synthetic backend configuration. The ordinary script checks Product and direct purchase. Set `PURCHASE_CASE=guards` to verify Showcase and merchant Offers routing and the mounted Wallet group-buy preview. Run with `VISUAL_MODE=light` and `VISUAL_MODE=dark`. The fixture intercepts the current Wallet and FX reads and confirms only a local demonstration join.


## Integrated Buyer and Wallet presentation

Use the exact source in [the receipt](../verification/dec17-integration/README.md). `MEMBER_CASE=personal` checks read retry, partial save and keyboard return. `MEMBER_CASE=skin` checks consent, the notebook editor and responsive footer in light and dark. Build with patch 0005 alone and set `EXPECT_SKIN_BAD_INSET=1` to reproduce the original oversized footer. Add patches 0006 and 0007 in the isolated copy for the corrected browser export.

The [Wallet keyboard runner delta](../verification/dec17-integration/wallet-keyboard-runner.patch) adapts Agent 4's existing script in an isolated checkout. Apply it with `git apply --check` followed by `git apply` and run the published Wallet transfer command on the candidate export. All financial responses are synthetic.


On the checkout with Agent 5 Consumer patch 0016, set `VISUAL_CASE=activity-copy` and run the Wallet harness in English light and Simplified Chinese dark. The fixture includes a transaction and notification. With patch 0008, add `EXPECT_ACTIVITY_ARIA=1` to assert the pressed state after changing the filter and returning from details.


## Creator Analytics and feature docks

Build the Consumer checkpoint with the applicable build repair. Run `MEMBER_CASE=analytics` with `VISUAL_LOCALE=en|ht|fr|es|zh-Hans` and `VISUAL_MODE=light|dark`. Add `EXPECT_CREATOR_ARIA=1` after patch 0009. Run `VISUAL_FEATURE=goodies|stayz|glowz node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT`. Set `VISUAL_MODE=dark` for the compact check. Set `EXPECT_FEATURE_TABS=1` after patch 0010 to require the active and inactive tab semantics.


For the compact Stayz Messages label use `VISUAL_FEATURE=stayz VISUAL_MODE=dark EXPECT_STAYZ_DOCK_FIT=1` with patch 0012. To check the Goodies dock language set `VISUAL_FEATURE=goodies`, `EXPECT_FEATURE_TABS=1` and `VISUAL_LOCALE=en|ht|fr|es|zh-Hans`. The test resolves existing labels from the tracked Goodies dictionary. For Creator draft retry use `MEMBER_CASE=draft-recovery`.


For Stayz Results recovery, set `VISUAL_FEATURE=stayz STAYZ_CASE=inventory` and run the feature harness. Use `EXPECT_STAYZ_RECOVERY_COPY=1` after patch 0013. The runner consumes Agent 4's tracked synthetic property manifest and intercepts the Buyer reads.

For Member Connections, apply 0009 before 0014 and build the Consumer export with the applicable Skin Archive build repair. Omit `EXPECT_CONNECTION_ARIA` for the original screen. The route runner intercepts synthetic Connections reads and covers delayed loading, retry, distinct lists, Friends empty and keyboard return from Notifications.

```sh
MEMBER_CASE=connections VISUAL_LOCALE=fr VISUAL_MODE=dark EXPECT_CONNECTION_ARIA=1 \
  node handover/agent-3/scripts/member-visual.cjs WEB_EXPORT OUTPUT
node --test tests/member-connections-rollout.test.cjs tests/member-profile-activity.test.cjs
```

For the Work discussion run use patch 0015 with the applicable build repair. Without 0015 omit `EXPECT_DISCUSSION_ALERTS`. The synthetic fixture delays and then rejects the first read, rejects the first post and like, and confirms each retry locally. The five supported locale values can be used with either appearance.

```sh
MEMBER_CASE=discussion VISUAL_LOCALE=fr VISUAL_MODE=dark EXPECT_DISCUSSION_ALERTS=1 \
  node handover/agent-3/scripts/member-visual.cjs WEB_EXPORT OUTPUT
node --test tests/member-profile-activity.test.cjs tests/creator-analytics-date-range.test.cjs
```

For Glowz Bookings, Provider Portfolio, Favorites Services and empty Explore search, use patch 0016 and export the app with the applicable build repair. Omit `EXPECT_GLOWZ_STATUS_SELECTED` for the untouched baseline. The runner opens the seeded read-only booking details and uses keyboard Tab to reach the partly offscreen Cancelled tab on the compact viewport.

```sh
VISUAL_FEATURE=glowz GLOWZ_CASE=bookings VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_GLOWZ_STATUS_SELECTED=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/components/glowz/GlowzTabs.tsx
```

For the normal guarded Habita route, use patch 0017 and the applicable build repair. Omit `EXPECT_HABITA_OVERLAY` for the baseline. The mounted test covers the saved and unavailable sheets, simulated offline and online transitions, and independent feature appearance after reload.

```sh
VISUAL_FEATURE=habita VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_HABITA_OVERLAY=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node --test tests/habita-homepage.test.cjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Habita/HabitaHomeScreen.tsx
```

For the normal Buyer Services route, use patch 0018 and export with the applicable build repair. Omit `EXPECT_SERVICES_CONTROLS` to observe the original control roles. The runner checks the existing guarded flows, offline and online transitions, compact dock geometry and keyboard dismissal.

```sh
VISUAL_FEATURE=services VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_SERVICES_CONTROLS=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node --experimental-strip-types tests/services-preview.test.mjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Services/ServicesHomeScreen.tsx
```

For the Rideza search and Quick Menu overlay replay, use patch 0019 and export with the applicable build repair. Omit `EXPECT_RIDEZA_CONTROLS` to record the original keyboard and Chromium accessibility-tree behavior. The browser runner uses read-only Buyer controls and intercepted synthetic data.

```sh
VISUAL_FEATURE=rideza VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_RIDEZA_CONTROLS=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node --test tests/rideza-homepage.test.cjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Rideza/RidezaHomeScreen.tsx
```

For Bidz compact categories, guarded Browse and My bids, apply patch 0020 and export using the applicable build repair. Omit `EXPECT_BIDZ_CONTROLS` for the original route. Search uses synthetic data and simulated offline and online events in the browser context.

```sh
VISUAL_FEATURE=bidz VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_BIDZ_CONTROLS=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node --test tests/bidz-homepage.test.cjs
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Bidz/BidzHomeScreen.tsx
```

For Konsoliss use patch 0021 and the normal Consumer export. Omit `EXPECT_KONSOLISS_CALC` for the original sheet. The runner resolves the existing locale catalogue and uses synthetic dimensions.

```sh
VISUAL_FEATURE=konsoliss VISUAL_MODE=dark VISUAL_LOCALE=fr EXPECT_KONSOLISS_CALC=1 \
  node handover/agent-3/scripts/feature-visual.cjs WEB_EXPORT OUTPUT
node --test tests/konsoliss-homepage.test.cjs tests/konsoliss-language-hook.test.cjs
node_modules/.bin/tsc --noEmit
```

For the current Membership surfaces, use Consumer `8ea9994309bbb49ce5297c5bc71719f7fbbb250f` and the normal export. The fixture returns two synthetic copy fields when `MEMBERSHIP_MANAGED_COPY` is set. Apply 0022 before running the Node tests.

```sh
MEMBER_CASE=membership-readback MEMBERSHIP_MANAGED_COPY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/member-visual.cjs WEB_EXPORT OUTPUT
node --test --test-name-pattern='WTX-TB-005' tests/home-following-preview.test.cjs
node --test tests/home-following-preview.test.cjs
```

## Wardrobe import and the exact source guard

Use Consumer `11b65a827b2f66e111af6224116e4e52d054c31d`. Apply 0022 through 0024 in order. Serve the normal Expo web export with the synthetic fixture settings above. `WARDROBE_MANAGED_COPY=1` seeds two test catalogue values. The historical baseline at `ae54617f7aa58783f43946859ee937561eb6214e` uses neither `WARDROBE_MANAGED_COPY` nor `EXPECT_WARDROBE_SELECTION`.

```sh
MEMBER_CASE=wardrobe EXPECT_WARDROBE_SELECTION=1 WARDROBE_MANAGED_COPY=1 \
  VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/member-visual.cjs WEB_EXPORT OUTPUT
node handover/agent-3/scripts/check-membership-source-guard.cjs
node --test tests/home-following-preview.test.cjs
node --test tests/main-home-refactor.test.cjs
node --test --test-name-pattern='WTX-TB-001' tests/home-design-preview.test.cjs
node_modules/.bin/eslint src/screens/Main/profilePreview/membership/WardrobeImportPreview.tsx
node_modules/.bin/tsc --noEmit
```

## Vendor Overview managed copy

Use Consumer `f6d282e8f3502d17e00bdfaf3ca6f3f62d3af7a6`. Expo-export the original source for the baseline. Export again after applying 0025 for the candidate. The Browser runner uses the ordinary B&P 2P sign-in and intercepts the CMS and merchant reads. Set `VENDOR_CASE` to `setup`, `active` or `action-error`.

```sh
VENDOR_CASE=action-error VENDOR_ERROR_BASELINE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/vendor-overview-visual.cjs BASELINE_EXPORT OUTPUT
VENDOR_CASE=action-error VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/vendor-overview-visual.cjs CANDIDATE_EXPORT OUTPUT
node --test tests/goodies-settlement.test.cjs
node_modules/.bin/eslint src/screens/businessSpace/BusinessSpaceHomeScreen.tsx
node_modules/.bin/tsc --noEmit
```

For the compact Vendor workspace header, compare a candidate export with 0025 to one with 0025 and 0026. The action-error fixture includes the existing status pill and a controlled financial retry.

```sh
VENDOR_CASE=action-error VENDOR_HEADER_CHECK=1 VENDOR_HEADER_BASELINE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/vendor-overview-visual.cjs EXPORT_WITH_0025 OUTPUT
VENDOR_CASE=action-error VENDOR_HEADER_CHECK=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/vendor-overview-visual.cjs EXPORT_WITH_0025_AND_0026 OUTPUT
```

## Combined candidate stack

Run `bash handover/agent-3/scripts/verify-candidate-stack.sh REPO REVISION NODE_MODULES OUTPUT` with Consumer `14349ff5cfb67b5b2ed5fc059a52b699bbde2238` and its pinned dependencies. This creates two isolated source copies inside `OUTPUT`, replays the pending patches in order and retains the baseline, candidate, purchase and focused logs. The full-suite exit status reflects the tested candidates. The latest passing base is `e278bb008e4c8785a4d25ec150961f261df4e044`. Set `VISUAL_CAPTURE=0` on the feature browser runner when replaying an existing screenshot baseline.

## Restricted General catalogue controls

Use the normal Buyer Expo web export from `14349ff5cfb67b5b2ed5fc059a52b699bbde2238`. Export again with 0028 for the candidate. General catalogue visibility, images, product rows and cart are served by the local browser fixture.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/general-pilot-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_GENERAL_PILOT_CONTROLS=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/general-pilot-visual.cjs CANDIDATE_EXPORT OUTPUT
GENERAL_PILOT_DENIED=1 EXPECT_GENERAL_PILOT_CONTROLS=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/general-pilot-visual.cjs CANDIDATE_EXPORT OUTPUT
node --test tests/general-import-phase{2,3,4-8}.test.cjs
```

## Shop messages and complete stack

Use the General design-preview Expo export from Consumer `b9ba30a14129a23aa20d7b103ce8e20e0e7fcd85`. Build a second export with 0029. The synthetic French CMS value exercises wrapping and comes from the same field as the Notifications row. The browser fixture blocks writes to account notifications, shop messages and blacklist services.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/shop-messages-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_SHOP_MANAGED_TITLE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/shop-messages-visual.cjs CANDIDATE_EXPORT OUTPUT
bash handover/agent-3/scripts/verify-candidate-stack.sh REPO e278bb008e4c8785a4d25ec150961f261df4e044 NODE_MODULES OUTPUT
```

Set `SHOP_MESSAGES_SCOPE=entry` for the confirmed empty conversation list. The complete stack applies 0029, 0030 and 0031 after the previously documented Consumer candidates.

## Flyz airport picker

Use the ordinary Consumer Expo web export from `3debae295eade2c837155c435ac48b2e4a30854c`. Build another export with 0032. Flyz mounts through the real Buyer shortcut using a synthetic compatibility registry. The external airport directory is intercepted locally and the script stops before any itinerary search or booking action.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/flyz-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_FLYZ_AIRPORT_CONTROLS=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/flyz-visual.cjs CANDIDATE_EXPORT OUTPUT
EXPECT_FLYZ_AIRPORT_CONTROLS=1 FLYZ_CANCEL_PROBE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/flyz-visual.cjs CANDIDATE_EXPORT OUTPUT
node --test tests/home-feature-entry-hook.test.cjs tests/home-feature-shortcuts.test.cjs tests/main-home-refactor.test.cjs
```

The Home assertions require the previously verified protected-source and Membership candidates when testing the whole pending source stack.

## Woulib appearance and Offer controls

Use the ordinary Consumer Expo web export at `895a2f1e52f8ac02911c5aaf1de1dfb9f4db556a`, then export again with 0033. The `14349ff5cfb67b5b2ed5fc059a52b699bbde2238` baseline has the same Woulib source. The script uses the synthetic Buyer shortcut and stops before publication or starting a ride.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/woulib-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_WOULIB_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/woulib-visual.cjs CANDIDATE_EXPORT OUTPUT
node --test tests/manual-appearance.test.cjs tests/home-feature-entry-hook.test.cjs tests/home-feature-shortcuts.test.cjs
```

Add `tests/main-home-refactor.test.cjs` after applying the complete stack for the 178-check replay.

## Gatherz Explore controls

Use a normal Buyer Expo web export at Consumer `5e198635cd2460ef180c9bfeab25fc39f93ba1c6` and a second export with 0034. The existing normal export at `14349ff5cfb67b5b2ed5fc059a52b699bbde2238` was reused for the baseline because the Gatherz source and navigation files match. Build offline with the synthetic publishable key from the shared fixture. The test mounts the real Buyer shortcut and reads the built-in Gatherz demo events.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/gatherz-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_GATHERZ_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/gatherz-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Gatherz/GatherzExploreScreen.tsx src/components/gatherz/shared.tsx
node --test tests/manual-appearance.test.cjs tests/home-feature-entry-hook.test.cjs tests/home-feature-shortcuts.test.cjs
```

Set `VISUAL_LOCALE` to `en`, `ht`, `fr`, `es` or `zh-Hans`. Use `light` for 390 × 844 or `dark` for 320 × 740. Add `tests/main-home-refactor.test.cjs` after applying the complete stack for the 178-check replay. Ticket purchase, event publication and device location are outside this fixture.

## Prezo dock, theme and Filters

Use a normal Buyer Expo web export at Consumer `84f667703e7faa32b1547c74be46e2c5b2c89be2` and export again with 0035. The original Prezo files match the earlier normal Buyer export at `14349ff5cfb67b5b2ed5fc059a52b699bbde2238`. The fixture supplies a synthetic Buyer and compatibility registry. Prezo reads its existing unconnected repository.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/prezo-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_PREZO_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/prezo-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/components/prezo/navigation/PrezoTabBar.tsx src/components/prezo/shared/{Selectors,SwitchToggle}.tsx src/components/prezo/campaign/FiltersSheet.tsx
```

Set `VISUAL_MODE=light` for 390 × 844 or `dark` for 320 × 740, and set `VISUAL_LOCALE` to `en`, `ht`, `fr`, `es` or `zh-Hans`. The replay stops at the existing empty catalogue and order routes.

## Arts & Lits search and Display options

Use the normal Consumer web export from `5835a64d82a841c50a1922ff6d15d6db533309b1` and a second export with 0036. The existing normal export at `14349ff5cfb67b5b2ed5fc059a52b699bbde2238` was reused for the baseline because the Arts & Lits source matches. The Buyer shortcut opens the built-in illustrative catalogue.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/arts-lits-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_ARTS_LITS_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/arts-lits-visual.cjs CANDIDATE_EXPORT OUTPUT
EXPECT_ARTS_LITS_ACCESSIBILITY=1 ARTS_LITS_ANIMATED=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/arts-lits-visual.cjs CANDIDATE_EXPORT OUTPUT
EXPECT_ARTS_LITS_ACCESSIBILITY=1 ARTS_LITS_PREVIEW_STATES=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/arts-lits-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/ArtsLits/PreviewSheet.tsx
node src/screens/ArtsLits/verify-native-v8.cjs
node src/screens/ArtsLits/verify-native-spill.cjs
```

Use `VISUAL_MODE=light` for 390 × 844 or `dark` for 320 × 740, and `VISUAL_LOCALE=en|ht|fr|es|zh-Hans`. Set `ARTS_LITS_PREVIEW_STATES=1` for `fr` or `ht` to exercise the existing local section-copy selector and simulated catalogue retry. Set `ARTS_LITS_BACKDROP=1` to verify pointer dismissal.

## Arts & Lits theme spill focus

Use a normal Buyer Expo web export at Consumer `88ba38e40b7dcfed02db9533c26c29e554aa9c8b` and a second export with 0037. The recorded baseline also has 0036, which changes the preview sheet only. When playing that baseline set `EXPECT_ARTS_LITS_ACCESSIBILITY=1`. Run the candidate with `EXPECT_ARTS_LITS_ACCESSIBILITY=0` when applying 0037 alone.

```sh
EXPECT_ARTS_LITS_ACCESSIBILITY=1 ARTS_LITS_ANIMATED=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/arts-lits-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_ARTS_LITS_SPILL_INERT=1 ARTS_LITS_ANIMATED=1 VISUAL_MODE=dark VISUAL_LOCALE=fr \
  node handover/agent-3/scripts/arts-lits-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/ArtsLits/SpillSurface.tsx
node src/screens/ArtsLits/verify-native-spill.cjs
node src/screens/ArtsLits/living-art/verify-home-handoff.cjs
```

## Frenzies Practice and compact dock

Use a normal Buyer Expo web export from Consumer `6f05457fa0d01949ee2162555cd155f8a845394a` and build another with 0039. The earlier normal web export at `88ba38e40b7dcfed02db9533c26c29e554aa9c8b` has the same Frenzies source. The fixture enters the existing virtual-credit practice route.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/frenzies-practice-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_FRENZIES_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 FRENZIES_ASSET_DIR=ASSETS \
  node handover/agent-3/scripts/frenzies-practice-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/screens/Frenzies/{FrenziesHomeScreen,FrenziesRpsLobbyScreen,FrenziesDemoScreen}.tsx
```

Supply the four named files from `momojdy/tiss_icons_assets` at `7843e8b8218ed33e3f9e6d166896735df9162131` in the optional asset directory. Their digests are in `verification/next-visual/frenzies-artwork.sha256`. Set `VISUAL_MODE=light` for 390 × 844 or `dark` for 320 × 740, and `VISUAL_LOCALE=en|ht|fr|es|zh-Hans`. The theme setting refers to Main. The fixture never starts a live match, tournament or payment.

## December 21 phone alerts

Use Consumer `69f6dca7619da29ec8eced244a0f33c7f905564e` and its pinned dependencies. Run the standard script on clean source, then apply 0040 in a disposable copy and run the candidate fixture. Run 0041 separately to replay the exact Home guard reconciliation.

```sh
node handover/agent-3/scripts/phone-alert-status-fixture.cjs BASE_REPO
EXPECT_PHONE_ALERT_RETRY=1 node handover/agent-3/scripts/phone-alert-status-fixture.cjs CANDIDATE_REPO
node --test tests/android-preview-phone.test.cjs
node --test tests/main-home-refactor.test.cjs tests/home-following-preview.test.cjs
node --test --test-name-pattern='WTX-TB-001' tests/home-design-preview.test.cjs
```

The fixture uses the actual component source with mocked Android, Expo channel and status reads. To reproduce General web evidence, export the existing component fixtures with `node scripts/export-home-design-preview.cjs EXPORT home-search-entry` or the `general-checkout` fixture and run the corresponding `scripts/check-home-search-entry-browser.cjs` or `scripts/check-general-checkout-browser.cjs` with `EXPORT OUTPUT`. The workflow pins and synthetic Expo variables are in `.github/workflows/home-search-entry-validation.yml`.

## Glowz profile switches

Use a normal Buyer Expo web export at Consumer `d0eea3da5058631c0db95a92eea8b8a7d3f400e9`, then export again with 0042. The prior 0032–0039 export can replay the baseline because that stack leaves Glowz source unchanged.

```sh
VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/glowz-profile-visual.cjs BASELINE_EXPORT OUTPUT
EXPECT_GLOWZ_SETTINGS_STATE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr VISUAL_CAPTURE=1 \
  node handover/agent-3/scripts/glowz-profile-visual.cjs CANDIDATE_EXPORT OUTPUT
node_modules/.bin/tsc --noEmit
node_modules/.bin/eslint src/components/glowz/GlowzToggleRow.tsx
```

Set `VISUAL_MODE=light` for the 390 × 844 case or `dark` for 320 × 740, and `VISUAL_LOCALE=en|ht|fr|es|zh-Hans`. The fixture uses only the existing local Glowz data and manual appearance.

## Stayz and Favs latest presentation

Use Consumer `a3c2f17a0d6762de04cfd5f8c8c5affbebe7ef55`. Export the normal Consumer app before and after 0043. The inventory fixture uses the synthetic published Stayz rows from Agent 4’s repository manifest.

```sh
VISUAL_FEATURE=stayz STAYZ_CASE=inventory VISUAL_MODE=light VISUAL_LOCALE=en VISUAL_CAPTURE=0 \
  node handover/agent-3/scripts/feature-visual.cjs BASELINE_EXPORT OUTPUT
VISUAL_FEATURE=stayz STAYZ_CASE=inventory EXPECT_STAYZ_RECOVERY_COPY=1 VISUAL_MODE=light VISUAL_LOCALE=en \
  node handover/agent-3/scripts/feature-visual.cjs CANDIDATE_EXPORT OUTPUT
node handover/agent-3/scripts/favs-options-visual.cjs FOLLOWING_FIXTURE_EXPORT OUTPUT
node --test tests/main-home-refactor.test.cjs tests/home-following-preview.test.cjs tests/general-favs-live.test.cjs tests/mobile-stability-dec21.test.cjs tests/stayz-buyer-discovery.test.cjs
```

For the Favs fixture follow the disposable source export in `.github/workflows/following-runtime-validation.yml`. The broad source suite uses 0041 alongside 0043. To replay Habita, Services, Rideza, Bidz and Konsoliss on the newer host, use Consumer `e3dc849b3d4590b22994e90f8121510ffb13946e` and the commands above for 0017–0021.
