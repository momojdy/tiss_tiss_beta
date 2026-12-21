# December 21 QA checkpoint

## Exact source and CI

The [independent Consumer run at 8d9d140](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50596516146) passed 82 isolated API assertions. The [sanitized hosted receipt](evidence/hosted-api-8d9d140.log) preserves checkout concurrency, ownership, pickup, driver isolation, courier completion, refund, staff moderation, CMS and recovery. It remains scoped to that commit. Admin was green at the audit revision `94f24651a2ec8d7a4d58a9ebaa3cc5f706c567f2` and at refreshed `db87063cdf11f66d3a90b94c74aa237b2c3df12a`. [Refreshed Admin](https://github.com/momojdy/tiss-admin/actions/runs/50782126578)

Refreshed Consumer `c3977094b0eb41a6acf49ac1d33d3555187dae57` independently passed clean dependency install, TypeScript, Expo export and anonymous Chromium boot. Newer hosted runs on this source fail one Goodies host regression and three protected Home checks. Financial concurrency, Edge Functions and the purchase guard still passed. The Goodies result occurs in the regression command under the CMS step. The protected Home checks fail against the expected Android/Browse baseline. Agent 2 retains these shared harness reservations. [CI delta](evidence/current-ci-delta.log) · [Expo run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50780512323) · [Build checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50780512188)

## Installed devices

The existing [build-only Android workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50778544985) compiled and signed an ARM64 development APK at `934f9731271fd1444efebd953a750b730a4e3ad0`. The signed preview OTA has its own distribution receipt. The Linux executor sees zero ADB devices, no KVM and no Xcode simulator tooling. Expo's managed simulator start is billed. Android and iOS installed acceptance remain blocked. [Build receipt](evidence/android-artifact.log) · [Tool preflight](evidence/native-preflight.log)

[Buyer Maestro flow](native/buyer-auth-appearance.maestro.yaml) stages synthetic sign-in, keyboard dismissal, scrolling, profile/settings, Main theme and language controls. It parsed locally. Agent 2 should reserve a compatible device and boot a development-client bundle connected to a local-only Auth fixture. Keep the app ID `com.wantiss.app.development`, leave production OTA off and use sandbox accounts. The flow needs installed execution before any native outcome is recorded. Native permission prompts, account change, language persistence and recovery remain separate device gates. Run the repository's existing recovery flow with the matching isolated bundle and OS. This handover uses the push skip marker because the Android OTA workflow listens to all pushes to main. The QA commands and evidence were run independently. No workflow dispatch or release activation was requested.

## WP-19 Goodies

The new [twelve-record Builder catalogue](manifests/goodies-builder-fixtures.json) has three distinct pizza, burger and custom fixtures in each state of availability, disabled storefront configuration, unavailable size and unavailable ingredient. The [executed component and transport suite](evidence/goodies-builders.log) passed 14 checks. It exercised the actual Builder row press and exact route for available listings, disabled and closed controls, variant fallback, exact prices, stale cart prices and an account change during a pending server read. Eighteen existing targeted scheduling, shared-cart and failure-recovery checks passed. [Targeted receipt](evidence/goodies-fallback.log)

The four-pillar order, delivery proof, moderation, refund and CMS assertions and courier role cases are preserved from the audited isolated Auth/PostgREST/Storage run. Those cases do not extend to a mounted same-record replay of the new Builder catalogue. Separate mounted cases remain for catalogue availability, pickup scheduling, independent and group cart controls, Help-pay and failed payment recovery, merchant and courier controls, refunds, settlement, and Goodies inbox/notification transitions. Use the existing pilot-off fixture boundary and retain the accepted nine fulfilment records.

## WP-20 Stayz

At `c7e72554b250be7ad1a963857cb4763873eb276c`, Agent 1's staged merchant upgrade and the existing nine-ID Stayz workload both passed in native PostgreSQL. Vendor, authorized staff and database observe the same states. Buyer discovery sees only the eligible released records. The updated suite covers role loss after waiting on a row lock, country review and publication, and cross-workspace denial. This receipt covers role-scoped RPCs with synthetic dependencies. [Merchant](evidence/merchant.log) · [Nine-ID upgrade](evidence/upgrade-stayz.log)

At `931bba8c9a4e7755a509d6bc37472bffbc379d83`, Agent 1's expiry test passed on a privately fingerprinted, read-only catalogue capture. It verified the expired booking after a Wallet lock wait and recovery of an already completed quote. The routine body stays outside the repository; the synthetic runner used no payment provider. Mounted Buyer conflict passed as described below. Guest controls and same-property Business Space/Admin mounts have their own acceptance gates. Cancellation and payout rules are the decision-blocked cases. [Expiry receipt](evidence/stayz-deadline.log)

Chromium on a fresh export of `931bba8c9a4e7755a509d6bc37472bffbc379d83` exercised the same published IDs through the Buyer property transport. It verified the three displayed rows, the exact property read, Back to results, the simulated date conflict exclusion, and the withdrawn-inventory empty state. The mounted fixture serves only synthetic responses. The merchant and Admin paths still need mounted readback against the same isolated store. [Mounted receipt](evidence/stayz-buyer-mounted.log) · [Property screenshot](evidence/stayz-exact-property.png)

## WP-05, WP-35 and General

- Socket-only schema restore with actual PostgreSQL dump and restore matched Agent 1's 18 catalog and effective-privilege sections, excluded operational rows and caught a drifted grant and policy. This is a synthetic comparison. A complete current hosted-schema restore needs Agent 1's protected export and the missing historical ledger lineage. [Restore receipt](evidence/schema-native.log)
- The wallet staged suite passed six client/quote/Finance checks before the Docker HTTP fixture failed at startup with exit 125. The same Wallet cursor was rerun successfully on socket-only PostgreSQL. The bound inbox native test passed account-change and legacy compatibility checks. A live isolated Realtime WebSocket run still needs the approved runner and service prerequisites. [Staged wallet](evidence/wallet-staged.log) · [Native cursor](evidence/cursor-native.log) · [Inbox](evidence/inbox-native.log)
- Preview inbox and the worker sink passed owner, confirmation, replay, expiry, opt-out, revocation, and cleanup checks. The legacy resend behavior reproduced before the scoped Agent 1 guard. No real delivery sink was used. [Preview](evidence/preview.log) · [Worker mock](evidence/preview-worker.log)
- The tracked General importer SQL passed the native rollout, reservation, worker role and rollback suites. The transport fixture checks passed with no external provider calls. [General SQL](evidence/general-sql.log) · [General source and fixtures](evidence/general-source.log)

## Coverage and commands

The [manifest](manifests/feature-acceptance.json) and [generated report](evidence/stable-id-report.json) preserve exact tested revisions, evidence digests, outcomes, acceptance layers, exercised control instances, recorded state IDs, record readback counts and scope by pillar. The supplemental QA state IDs are linked to the shared screen and interaction inventories. A hashed historical receipt remains visible outside current-pass counts. Agent 2 owns integration into the shared programme reporter and inventory.

```sh
node --test handover/agent-4/scripts/report-feature-acceptance.test.cjs
node handover/agent-4/scripts/report-feature-acceptance.cjs handover/agent-4/dec21/manifests/feature-acceptance.json
node --test handover/agent-4/scripts/goodies-builder-variants.test.cjs
ADB_BIN=/path/to/adb bash handover/agent-4/scripts/native-target-preflight.sh
node handover/agent-4/scripts/stayz-buyer-mounted.cjs "$WEB_EXPORT" "$OUT/stayz"
node --test handover/agent-4/scripts/schema-compare.native.test.cjs
```

Use `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` as documented in the Agent 1 handover. The snapshot comparator also uses PostgreSQL 17 `psql`, `pg_dump` and `pg_restore`; point `WANTISS_PG_CLIENT_BIN` at these executables if the embedded server bundle lacks them. The browser runner uses the existing Expo offline verification bundle and Playwright/Chromium setup. The next eligible feature replay after the Goodies and Stayz closure gates is Glowz followed by Gatherz.
