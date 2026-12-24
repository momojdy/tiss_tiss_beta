# Mounted browser reproduction

Use the Consumer and Admin revisions pinned in [the checkpoint](README.md). Work in disposable copies. Set up Node 24, Chromium and `playwright` 1.51.1 or newer. Resolve `playwright` through Node as usual, or set `NODE_PATH` to your isolated tooling directory. Set `CHROMIUM` if your executable differs from `/usr/bin/chromium`.

Build the Expo web exports with the locked packages using `npm ci --legacy-peer-deps --ignore-scripts`. The plain Admin web export also needs `npm install --no-save --package-lock=false --legacy-peer-deps --ignore-scripts react-dom@19.3.1 react-native-web@0.21.4` in the disposable copy. Prepare environment for both exports as follows.

```sh
export EXPO_OFFLINE=1 EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 CI=1
export EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co
export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_offline_verification_only
./node_modules/.bin/expo export --platform web --max-workers 2 --output-dir "$WEB_EXPORT"
```

The Supabase hostname is required by the app's source guard. The credential above is synthetic. Serve the exports only through the supplied Playwright runners. The runners fulfill fixture responses in the browser and deny other external requests.

## Goodies Builder and voice recovery

Before exporting Consumer in its disposable copy, install the fixture entry with these commands. `DELIVERY_ROOT` is the repository checkout containing this handover.

```sh
cp "$DELIVERY_ROOT/handover/agent-4/dec24/fixtures/lifecycle-entry.tsx.txt" qa-lifecycle-entry.tsx
printf "%s\n" "import './qa-lifecycle-entry';" > index.ts
# Export to LIFECYCLE_WEB using the Expo command above.
cd "$DELIVERY_ROOT"
node handover/agent-4/scripts/lifecycle-mounted.cjs "$LIFECYCLE_WEB" "$GOODIES_OUTPUT" goodies
node handover/agent-4/scripts/lifecycle-mounted.cjs "$LIFECYCLE_WEB" "$VOICE_OUTPUT" voice
node handover/agent-4/scripts/lifecycle-mounted.cjs "$LIFECYCLE_WEB" "$CART_OUTPUT" cart
```

Goodies opens the production Builder via Store on each existing catalogue ID. The mounted cart receipt reads application state behind the visible confirmation. It tests the chosen option IDs and price without placing an order. The Add to Order control was reached by visible text because the web control does not expose a button role. The voice fixture mounts the production shared recorder and player. Chromium denies the microphone, and the private signing endpoint returns 403 twice for the same object. Changing to a stale conversation rejects the prior attachment before signing. No audio was recorded or played. The Cart mode uses the three available Builder records to switch from pickup to delivery scheduling, reset to ASAP, dismiss the group sheet and verify personal cart contents and absence of mutations.

## Stayz same-property paired lifecycle

Use the unmodified full Consumer and Admin exports. Follow Agent 5's paired [configuration](../../agent-5/dec21/STAYZ-MOUNTED-CROSS-ROLE.md) for `WANTISS_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_CONSUMER_EXPORT`, `WANTISS_ADMIN_EXPORT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT` and `WANTISS_STAYZ_OUTPUT`. Use a separate output directory for each run.

```sh
node --test --test-isolation=none --test-reporter=tap handover/agent-4/scripts/replay-stayz-mounted.cjs
WANTISS_STAYZ_VERIFY_DRAFT_EDIT=1 \
  node --test --test-isolation=none --test-reporter=tap handover/agent-4/scripts/replay-stayz-mounted.cjs
```

The wrapper reuses Agent 5's assertions and the existing nine PostgreSQL property records. It serves the exact loopback origin's GET and HEAD requests using Node while preserving the browser's deny-by-default proxy. Chromium's proxied loopback GET failed despite a direct GET returning 200. Forwarding HEAD also restores the app's web connectivity check against `/`.

For the candidate run, apply [Agent 5 patch 0046](../../agent-5/patches/0046-consumer-stayz-preserve-unchanged-property.patch) in the disposable Consumer copy after `git apply --check`. Export anew, point `WANTISS_CONSUMER_EXPORT` to that candidate export and rerun the draft-edit command. The unchanged main failure and the patched result have separate logs and digests.

The separate Buyer replay uses the full Consumer export with the same catalogue. Set the guest flag to check adult, child and room minimums, changed values and persistence after reopening. This reuses the existing conflict and empty-state assertions.

```sh
WANTISS_STAYZ_VERIFY_GUESTS=1 CHROMIUM=/usr/bin/chromium   node handover/agent-4/scripts/stayz-buyer-mounted.cjs "$WANTISS_CONSUMER_EXPORT" "$STAYZ_BUYER_OUTPUT"
```
