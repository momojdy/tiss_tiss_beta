# December 24 visual verification

Consumer application base `635d7503df30b939b0768f5e6e9dd99b6c46fb50`. The combined fixture was built from Consumer main `cfff8ca186d95c7440ef6d83a6dadce71e4a6901`. Consumer main `5c745bfc` added Agent 1 handover files without changing that application. Admin main `e4959c62a76e1fd6b3f8071be0deb80500db98c7` was refreshed for this pairing. The work was isolated from application main, live services and deployment.

## Reconciled deliveries

[Patch matrix](patch-matrix.log) records forward and reverse applicability. The combined current-source export carried 0038, 0039, 0040, 0042 and 0043. Patches 0039 and 0043 remain absent on application main. Agent 2 owns integration and verification at the resulting revision.

| Patch | Exact scope and fresh result |
| --- | --- |
| 0039 | Frenzies practice controls and compact dock at 320 × 740, French account and dark setting. Existing virtual-credit refill and return to lobby passed without external writes. [Mounted result](frenzies.log) |
| 0040 | Android alert read recovery in the existing component fixture. Read-only retry recovered. The existing permission and delivery mocks passed separately. [Fixture result](phone.log) |
| 0042 | Glowz Profile switch checked and locked state at 320 × 740, French account. Glowz manual dark persisted across reload while the Main setting stayed independent. [Mounted result](glowz.log) |
| 0043 | Stayz Current Results substituted inventory-error, populated, detail return and empty states at 390 × 844 in English light. The internal diagnostic stayed absent. [Mounted result](stayz.log) |
| 0044 | Replaces the still-applicable part of 0041. The storefront guard reverses documented owner-approved layers to the original recorded hash and checks the localized engagement call. Other 0041 hunks are superseded. [Baseline](focused-baseline.log) · [90 focused checks](focused-candidate.log) |
| 0045 | Exposes `aria-busy` on the existing voice playback button. Verified inactive, busy, failed and recovered states through keyboard input. The renderer, labels, signed URL expiry and playback logic stay in the existing component. [Baseline](voice-baseline.log) · [Candidate](voice-candidate.log) |

The 21 purchase lock checks and 39 manual appearance, Stayz, stability and voice checks passed. [Purchase guard](purchase-guard.log) · [Targeted guards](slice-guards.log)

## General discovery evidence

The existing browser runner mounted current search, results and camera components with synthetic catalogue content and a virtual camera. Search passed at 320, 390 and 430 × 844. The camera fixture passed resize, drag, sheet expansion, scroll separation, capture and scan handoff. English was exercised. The fixture used synthetic pricing and the tracked catalogue image. Live image matching, actual mobile permissions, software keyboard, quota enforcement and five-account-language presentation remain acceptance gates for the new surfaces. [Runner results](general-search.json)

| PNG | Source surface | Capture |
| --- | --- | --- |
| [Camera crop and matches](home-camera-crop-390.png) | Existing Home Search Entry parent `WTX-GENERAL-SEARCH-C-794ada231116`, nested `HomeVisualSearchView` | Chromium 156.0.8078.79, Linux, Playwright, 390 × 844, DPR 1, English light, synthetic catalogue and virtual camera |
| [Gallery crop and similar items](similar-dark-390.png) | Nested `PreviewScreenshotSearchSheet`, individual ID requires register assignment | Same Chromium and viewport, English manual dark, synthetic catalogue |
| [Voice failed playback](voice-retry-320-dark.png) | Main Messages parent `WTX-GENERAL-C-f75d7419cacd`; actual shared `VoiceMessage` in the isolated component host | Chromium 156.0.8078.79, Linux, 320 × 740, DPR 1, English dark, simulated media with synthetic storage response. Source is the combined application base plus 0045. |

The voice component runner also exercised permission denial, recorded-draft preview, cancel, failed send and retry in two widths. It used simulated permission, media clock and send callbacks. Its intercepted Supabase storage request verified the existing exact-path and five-minute signature parameters. Integrated Main, Shop, Business Space, group and feature chat overlays and installed permissions and keyboard remain open.

## Reproduction

From an isolated Consumer checkout of the recorded base with dependencies installed, apply 0038, 0039, 0040, 0042 and 0043 and then 0044 and 0045. The app source belongs to Agent 2 for controlled integration. Separate baseline and candidate export directories are useful for comparison.

```sh
for id in 0038 0039 0040 0042 0043 0044 0045; do
  git apply --check handover/agent-3/patches/"$id"-*.patch
  git apply handover/agent-3/patches/"$id"-*.patch
done
export CI=1 EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 SENTRY_DISABLE_AUTO_UPLOAD=true
export EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co
export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_visual_fixture_only
npx expo export --platform web --max-workers 2 --output-dir /tmp/wantiss-dec24-app
EXPECT_FRENZIES_ACCESSIBILITY=1 VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/frenzies-practice-visual.cjs /tmp/wantiss-dec24-app /tmp/wantiss-dec24-frenzies
VISUAL_FEATURE=stayz STAYZ_CASE=inventory EXPECT_STAYZ_RECOVERY_COPY=1 VISUAL_MODE=light VISUAL_LOCALE=en VISUAL_CAPTURE=0 node handover/agent-3/scripts/feature-visual.cjs /tmp/wantiss-dec24-app /tmp/wantiss-dec24-stayz
EXPECT_GLOWZ_SETTINGS_STATE=1 VISUAL_MODE=dark VISUAL_LOCALE=fr node handover/agent-3/scripts/glowz-profile-visual.cjs /tmp/wantiss-dec24-app /tmp/wantiss-dec24-glowz
EXPECT_PHONE_ALERT_RETRY=1 node handover/agent-3/scripts/phone-alert-status-fixture.cjs "$PWD"
node scripts/export-home-design-preview.cjs /tmp/wantiss-dec24-search home-search-entry
node scripts/check-home-search-entry-browser.cjs /tmp/wantiss-dec24-search /tmp/wantiss-dec24-search-results
node handover/agent-3/scripts/export-voice-visual.cjs "$PWD" /tmp/wantiss-dec24-voice
EXPECT_VOICE_BUSY=1 node handover/agent-3/scripts/voice-playback-visual.cjs /tmp/wantiss-dec24-voice /tmp/wantiss-dec24-voice-results
node --test tests/message-interactions-voice.test.cjs tests/android-preview-phone.test.cjs tests/home-visual-search-localization.test.cjs tests/visual-search-quota.test.cjs tests/general-browse-favs-diversity.test.cjs tests/home-search-entry-appearance.test.cjs tests/home-following-preview.test.cjs
node --test tests/manual-appearance.test.cjs tests/mobile-stability-dec21.test.cjs tests/home-category-dark-appearance.test.cjs tests/stayz-buyer-discovery.test.cjs tests/message-interactions-voice.test.cjs
node --test --test-name-pattern=WTX-TB-001 tests/home-design-preview.test.cjs
npx tsc --noEmit
```

The browser commands require Playwright and Chromium, available through `NODE_PATH=/workspace/tools/node_modules` and `CHROMIUM=/usr/bin/chromium` in the executor. All browser tests use loopback and intercept or abort external traffic. The public publishable-key string above is a deliberate fixture placeholder.

## Installed Android and iOS

Android development run `50859345257` compiled and validated the signature for the ARM64 APK at application revision `635d7503df30b939b0768f5e6e9dd99b6c46fb50`. Artifact `17464450699` is 62,677,953 bytes with archive SHA-256 `9fd4dfbf520b46d25f57a923abae5ef6f8db9f3984f35ae0ded30a41aa340364`. The artifact CDN returned HTTP 403 in the executor. OTA run `50859345141` failed its installed-runtime check. The selected Linux executor has x86_64 Android 35 images, lacks /dev/kvm, has no compatible device attached and has no iOS simulator. The APK fingerprint and installed app behavior still require Agent 4 verification on the compatible isolated target. Original founder recordings remain needed for exact reference comparison. WP-03, WP-09 visual and WP-36 visual remain open.
