# Installed-device replay

The Consumer flows target `com.wantiss.app.development` for both Android and iOS. Use a development build with the exact native and JavaScript revisions that Agent 2 verified. Use an isolated fixture backend and a signed-in Buyer named `Visual Sample` on Home. Enable the General design preview for the fixture and use English. The flows launch the development application without clearing data and require the synthetic account marker before interacting with Membership or Wallet.

Run one flow per prepared Home state. Set Main and Wallet appearance independently in the application before running the light or dark case. Keep reduced motion and viewport choices in the capture metadata. The Membership flow pages through all seven tiers, checks the Basic and Black Diamond benefits overviews, and returns to Me. The Wallet flow walks two guide contexts, tests the native Back key on Android, dismisses the guide on iOS and exercises the search keyboard. The guide's delayed-layout and missing-target cases still require their dedicated fixture and remain separate from this smoke. Neither flow confirms a payment or changes production data.

```sh
maestro check-syntax handover/agent-3/scripts/native/membership-pager.yaml \
  handover/agent-3/scripts/native/wallet-spotlight.yaml
maestro test --device "$WANTISS_DEVICE" --test-output-dir "$NATIVE_OUTPUT/membership" \
  --format JUNIT --output "$NATIVE_OUTPUT/membership.xml" handover/agent-3/scripts/native/membership-pager.yaml
maestro test --device "$WANTISS_DEVICE" --test-output-dir "$NATIVE_OUTPUT/wallet" \
  --format JUNIT --output "$NATIVE_OUTPUT/wallet.xml" handover/agent-3/scripts/native/wallet-spotlight.yaml
```

Record device model, Android ABI or iOS simulator architecture, OS, viewport, text scale, language, appearance, reduced motion, signed build ID and hash, JavaScript source revision, runtime version, fixture identity and the test exit code. Map the Membership flow to `WTX-PROFILE-PREVIEW-C-2af9b22e2e0f` and `WTX-MEMBERSHIP-PREVIEW-C-e0b608e0dd4d`. Map Cash In and its Spotlight to `WTX-WALLET-FUNDING-C-3cc62e07a199` and `WTX-WALLET-FUNDING-C-10d3b4c6dbc9`. Retain only screenshots with the synthetic account.

## Platform bundle reproduction

Prepare the `candidates` directory with `verify-candidate-stack.sh` at Consumer `e278bb008e4c8785a4d25ec150961f261df4e044`. Use clean Tiss Admin `9d941754488c31daa5e28a81145250dc783cc2dc` with its pinned dependencies. From each checkout execute the following export. Set `BUNDLE_DIRECTORY` to a separate output folder per application.

```sh
CI=1 EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 SENTRY_DISABLE_AUTO_UPLOAD=true \
  EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co \
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_visual_fixture_only \
  node_modules/.bin/expo export --platform android --platform ios --max-workers 2 --output-dir "$BUNDLE_DIRECTORY"
node handover/agent-3/scripts/native/check-platform-bundles.cjs CONSUMER_EXPORT ADMIN_EXPORT
```

The export is compile-only. For installed testing, build separately with the development profile and point that build at the isolated fixture backend. The public evidence contains Hermes hashes, asset counts and sanitized results. The installable builds and device runs remain open.
