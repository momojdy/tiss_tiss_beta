# December 25 QA checkpoint

Only `handover/agent-4/` is reserved. Agent 2 retains package and lockfile integration, shared tests, application code and migration versions. Agent 3 owns the protected Buyer presentation and Agent 5 owns the Admin and Stayz presentation. Record receipt and the integration commit separately from the candidate results below. Local browser verification used Linux x86_64, Node 24.22.3, Chromium 156 and a 412 × 880 touch viewport for checkout. Native database tests used PostgreSQL 17.6.

| Scope | Exact source revision |
| --- | --- |
| Consumer CI and Expo-alignment reproduction | `41a754dfbe67e33fa7c183d241d300e1578bd793` |
| Consumer follow-up Home and General replay | `a3ffc9897352bf7c8f92ed0518ef02166cbbd09b` |
| Admin size review | `c433275e6a01110422e875b00dd6d649ded5e53c` |
| Refreshed Consumer main before reporting | `f0afcad8ac60f8d1f463156e315cc8bcd0f37bbb` |

The later Admin head `125c54b151617f8c47b25a40956e88ff898afde0` passed hosted Admin validation. The permission-scoped Konsoliss and General Account Studio changes there are outside the earlier isolated size-review receipt. [Admin workflow](https://github.com/momojdy/tiss-admin/actions/runs/51697631784)

## CI recovery for Agent 2

The recorded Expo workflow failed at Doctor. Edge Functions, settlement concurrency and isolated API integration passed in the same run. The OTA job stopped at the prerequisite wait step before runtime validation or publication. Keep both publication gates. [Expo run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050565) · [Build checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050556) · [OTA run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050583)

1. The exact workflow command reproduced Home at 303/304. Its deliberately unauthorized Product edit was rejected with the new Group Buy diagnostic. Apply Agent 3's one-line exact diagnostic patch. It preserves the rejection and all protected hashes. The candidate passed 304/304 on both tested Consumer revisions. [Main receipt](evidence/home-main.log) · [Refreshed candidate](evidence/latest-home-candidate.log) · [Exact patch](../../agent-3/verification/dec24-evening/group-browse-rejection-label.patch)
2. Apply the locked Expo SDK 58 candidate in a disposable Consumer checkout. It aligns `expo` to `58.1.5`, `expo-linking` to `58.0.18`, `expo-task-manager` to `58.0.17` and `expo-updates` to `58.0.25`. The clean locked install, Doctor (20/20), TypeScript, lint, Expo runtime alignment and 14 voice and mobile stability assertions passed. This changes the dev-client dependency set. Agent 2 should produce and inspect a compatible authorized development build before any installed test or OTA decision. [Package and lock patch](patches/expo-sdk58-patch-versions.patch) · [Doctor](evidence/doctor-proxy.log) · [TypeScript](evidence/tsc-candidate.log) · [Runtime](evidence/runtime-candidate.log)
3. General has a separate source integrity failure after `783f3c35189671108683b2346c2db46b4e0bab5c`. The Buyer size-guide changes altered `GeneralProductPresentation.tsx`. The reversible Group Buy comparison restores to `788ecb7d3aed2cb3bc4550df9f2badb6fae0301c`, while the protected baseline expects `b335acf79765d523e975842ef8b4338533712e17`. Agent 2 and Agent 3 should reconcile the authorized size delta with the protected baseline. The Home diagnostic patch does not authorize that delta. [Exact failing assertion](evidence/general-protected-surface-main.log) · [Agent 5 coordination](../../agent-5/dec25/INTEGRATION.md)

Consumer main picked up the same four Expo versions in `ee87d7ea1c949353730ccf0428cfd92a68ddf8b7` during the audit. All 943 lock entries match the isolated package candidate by package path, version, resolved URL and integrity. The lockfile serialization differs. Use the tracked main lockfile and retain this patch as the candidate reproduction. The Home patch still needs integration. [Lock comparison](evidence/landed-lock-comparison.log)

The full web export and the two-platform Android and iOS Hermes export exited 0 on the isolated Expo candidate. Chromium passed all ten mounted Consumer Auth cases with isolated responses. The native receipt contains the JS bundle checksums and asset counts. [Web export](evidence/web-export.log) · [Native export](evidence/native-exports.log) · [Browser receipt](evidence/auth-browser.log)

The clean install of the tracked lock on Consumer `f0afcad8ac60f8d1f463156e315cc8bcd0f37bbb` passed Doctor 20/20, TypeScript, the runtime guard and 14 mobile and voice checks. GitHub Actions at `ee87d7ea` passed Expo validation, settlement concurrency, Edge Functions and the isolated API job with 82 recorded passes including restore. The hosted Home suite still returned 303/304 with the same Group Buy diagnostic and OTA stopped at the prerequisite gate. [Tracked-lock Doctor](evidence/integrated-doctor.log) · [Expo workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51697398383) · [Home workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51697398393) · [OTA workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51697398391)

Run the workflow test list from `typecheck-and-build.yml` in the pinned Consumer checkout. On the earlier base, apply the two independent candidates with `git apply --check` first. Use Node 24 and a clean locked install. The `NODE_USE_ENV_PROXY` setting lets Node 24 reach the Expo Doctor service through an already configured proxy.

```sh
npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
NODE_USE_ENV_PROXY=1 npx --yes expo-doctor
./node_modules/.bin/tsc --noEmit
npm run lint
EXPO_OFFLINE=1 npm run check:expo-runtime
node --test tests/mobile-stability-dec21.test.cjs tests/message-interactions-voice.test.cjs
```

## Independent backend checks

- **Voice staging:** The tracked bucket has a 6 MiB limit. Native PostgreSQL accepted oversized metadata for the conversation owner while the send RPC rejected its use with `22023`. The strict tracked-source regression fails with exit 1. The staged privacy and size candidates passed 2/2, including the exact boundary, the permission probe, denial above the limit and independent size-guard rollback. The cleanup test exercises an explicit selection and deletion of the fixture's abandoned metadata. It preserves recent staging, attached messages and other buckets. The test does not reclaim physical objects or set retention policy. Verify managed Storage compatibility with Agent 1 before integration. [Observed main](evidence/voice-baseline.log) · [Strict main](evidence/voice-strict.log) · [Staged candidates](evidence/voice-size-candidate.log)
- **General:** Verified protected routine bodies through the December 24 publication and supplier-media sequence, including `20261224145933`, `20261224152528`, `20261224154215` and `20261224184044`. The isolated fixture checked listed markets, staff authority, rights, SKU-specific media and kits, and kept Group Buy checkout closed. On the refreshed Consumer revision, the fifth migration `20261225003928` exercised reverse-ordered draft SKUs through the real trigger with exact price, stock and image associations. The separate manager market candidate passed authority rechecks after waiting and the rollback control. Admin passed 4/4 focused checks including the canonical size-data read. Preserve the December 25 guards and skip both superseded December 24 General publication candidate files. The isolated scope leaves the protected full 660-version comparison and mounted checkout and feedback open. [Protected bodies](evidence/latest-protected-body.log) · [Four increments](evidence/general-four-migration.log) · [SKU options](evidence/latest-general-options.log) · [Market authorization](evidence/latest-manager-market.log) · [Admin](evidence/latest-admin-general.log)
- **Glowz and Gatherz:** Agent 1's candidate-only replay on Consumer `a3ffc989` verifies resource reassignment during a lock wait, foreign actors, invalid admissions, aggregate overbooking and revoked access. A competing pool admits one aggregated request. The isolated fixture exercises no booking, issuance or payment. Ownership decisions gate transactional acceptance. [Receipt](evidence/resources-preconditions.log)
- **Fit District display:** The tracked `20261225004834` migration replayed its isolated option-lookup dependency. Three existing option forms passed all five locales through the actual SQL function, including unmatched fallback. The test checked the synthetic SKU facts and private ACLs before publishing the receipt. It does not validate the mounted Buyer view or the wider catalogue. [Test](general-option-display.test.cjs) · [Receipt](evidence/fit-district-option-display.log)

Run the voice test from the Consumer top level with the same PostgreSQL 17.6 and `pg` settings as the [existing runner](../dec24-evening/GOODIES-REPLAY.md). The default run characterizes the current gap. Strict mode requires rejection at staging. Apply the size candidate in the test process only.

```sh
node --test handover/agent-4/dec25/voice-upload-boundary.test.cjs
WANTISS_VOICE_UPLOAD_STRICT=1 node --test handover/agent-4/dec25/voice-upload-boundary.test.cjs
WANTISS_VOICE_UPLOAD_STRICT=1 WANTISS_VOICE_SIZE_CANDIDATE=1 \
  node --test handover/agent-4/dec25/voice-upload-boundary.test.cjs
python3 -B handover/agent-1/dec25/build.py
python3 -B handover/agent-1/dec25/test.py --options
python3 -B handover/agent-1/dec25/test.py --market
node handover/agent-1/dec25/resources.cjs
node --test handover/agent-4/dec25/general-option-display.test.cjs
```

## Mounted Goodies pickup

Chromium mounted the actual Store, product, cart and checkout for the three existing pickup records on Consumer `41a754df` with the isolated Expo lock candidate. Two ASAP orders and one scheduled order used the same synthetic catalogue, live local Auth, PostgREST and PostgreSQL. Each verified the exact selected SKU, USD 3 total and one Wallet debit. The produce-stall request persisted before its browser response was dropped. Retrying through the UI reused the same idempotency key and produced one order and one debit. The coffee-roaster stayed `scheduled` with the exact submitted timestamp. Buyer and Business Space REST, the Admin Orders RPC and PostgreSQL agreed on the identical three order UUIDs. The standard isolation cases also checked unrelated Buyer, unrelated vendor and restricted staff denial. The UI scope here is Buyer checkout. CMS content came from the same database through a test projection. [Execution log](evidence/buyer-checkout-app-metro.log) · [Same order and SKU receipts](evidence/checkout/paired-readback.json) · [Scheduled confirmation](evidence/checkout/coffee-roaster.png)

The same three catalogue records also passed hosted-group cart creation, item sync, combined-cart review and mounted Wallet checkout in a separate disposable run. The compact database fixture needed the existing `pgcrypto` extension and the tracked product foreign key for the PostgREST relationship. The runner waits for the asynchronous estimate before paying. The host's exact SKU and one USD 3 debit matched the isolated readbacks. Three group UUIDs and order UUIDs were retained. This scope exercises a single contributing host in each group. Guest contributions, Shared Bill, Help-pay, card recovery, own-driver and moderation/control acceptance remain open. [Group replay](evidence/mounted-group-three.log) · [Group readbacks](evidence/group-checkout/paired-readback.json) · [Isolated setup failure](evidence/group-fixture-baseline.log)

Use the [pinned local service setup](../dec24-evening/GOODIES-REPLAY.md) and the paths below from the delivery checkout. The fixture export loads the app's Metro resolution rules. A default Metro config caused a native-only module to fail before the fixture sign-in screen. Keep the stand-alone service and export directories disposable.

```sh
export WANTISS_EVENING_CONSUMER="$CONSUMER_CHECKOUT"
export WANTISS_MOUNTED_PICKUP_CHECKOUT="$PWD/handover/agent-4/dec25/goodies-buyer-checkout.cjs"
export WANTISS_CHECKOUT_EXPORT="$LOCAL_OUTPUT/checkout-web"
export WANTISS_CHECKOUT_OUTPUT="$LOCAL_OUTPUT/checkout-browser"
bash handover/agent-4/dec25/build-goodies-checkout.sh "$CONSUMER_CHECKOUT" \
  "$LOCAL_OUTPUT/checkout-fixture" "$WANTISS_CHECKOUT_EXPORT"
node handover/agent-4/dec24-evening/replay-goodies.cjs \
  --native-bin "$WANTISS_NATIVE_PG_BIN" --report "$LOCAL_OUTPUT/pickup-checkout.json"
WANTISS_MOUNTED_GROUP_CHECKOUT=1 WANTISS_CHECKOUT_OUTPUT="$LOCAL_OUTPUT/group-browser" \
  node handover/agent-4/dec24-evening/replay-goodies.cjs \
  --native-bin "$WANTISS_NATIVE_PG_BIN" --report "$LOCAL_OUTPUT/group-checkout.json"
```

## Installed Android and iOS

The Linux executor has ADB 37.0.3 and no authorized Android device, KVM or Xcode tooling. Maestro reported 2.13.0. The agent-device wrapper timed out after its configured Docker container failed to start. Artifact `17464450699` is an ARM64 Android development build for `com.wantiss.app.development`, min API 24 and target API 36. It needs an authorized ARM64 test device and Metro from the matching development source. Use an isolated backend transport and verify its destination before supplying the synthetic credentials. Record the device API, installed build and runtime check before running the existing Maestro flow. Installed Android and iOS acceptance are open. [Preflight](evidence/native-target.log) · [Artifact receipt](../dec24/evidence/android-artifact.json)

The fresh ARM64 build at `ee87d7ea` generated native configuration and then failed at Gradle plugin resolution before APK assembly. It could not resolve Foojay resolver `1.0.0` in the React Native Gradle settings. The same public plugin marker returned HTTP 200 from Cloud. The CI log does not establish the cause of the runner's resolution failure. A successful build-only retry and an authorized target are still required. [Build failure](evidence/android-build-failure.log) · [Build workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51697398387)

## Integration checkpoints

The refresh contains no recorded integration for the pending Stayz 0046, 0054, 0066 and 0067 or the Consumer Sticker 0051. Reuse the existing paired property and eight mounted Sticker receipts after the exact integration revisions are recorded. Verify unchanged-editor zero writes, real single-save, exact booking and timestamp cursor, tenant switch and staff revocation on those revisions. The staged voice privacy and size guards, Glowz account isolation, merchant revocation, booking deadline and General voucher/fulfillment receipts still need the individual integration commits and focused reruns. The successful tracked General migration checks remain separate from those candidates. Full lifecycle and installed acceptance remain open. [Agent 1 dependencies](../../agent-1/dec25/README.md) · [Agent 5 integration queue](../../agent-5/dec25/INTEGRATION.md)
