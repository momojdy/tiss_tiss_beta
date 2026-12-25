# December 25 hybrid and transactional QA

Consumer application `9c5b9e5727a7b21c0b0e7265a2366b845d35d303`, Admin `567bc9d1ed6cb4b4eee171a445134afe874cf696`. The subsequent Consumer handovers include operator candidate `c92a20b88a8e398a5c1031740c922c86bc68cea6` and Agent 1's Glowz scheduling candidate `460ee182`. These commits deliver reviewable inputs. Application integration is still with Agent 2. Agent 4 reserves only `handover/agent-4/`. [Founder decision](https://github.com/momojdy/tiss_tiss_beta/issues/39) · [Agent 1 contracts](../../agent-1/dec25/evening/README.md) · [Agent 5 reservation](../../agent-5/dec25/INTEGRATION.md#december-25-hybrid-ownership-and-refreshed-queue)

## Hybrid ownership and same-record verification

Agents 1 and 5 can use `hybrid-catalogue.cjs` as the shared QA catalogue for each vertical. Each has three realistic examples, 14 actor variants with three distinct identities per variant, and eight contexts per example. The approved business and independent contexts are separate. The dual-role account uses both and the calendar IDs, draft IDs, review IDs and operator selection stay distinct. Each fixture represents a test actor and an assumed isolated grant, with eligibility reserved to the approved decision source. Public records, operator draft IDs, resource assignments and staff review receipts have separate observation contracts.

The catalogue and internal resource replay passed 4/4. The replay used Agent 1's real private lock, binding, calendar and aggregate-demand helpers in PostgreSQL 17.6. It checked stale calendar assignments and revisions, foreign operator scope, authority changes during a lock wait, and three last-capacity races with one aggregate admitted in each. It exercised a synthetic authority adapter.

The separate newly delivered Glowz scheduling candidate also passed its independent replay. It tested actual candidate calendar intersections, provider revocation during a wait, stale snapshots, one winner for the overlapping interval and same-key recovery. No appointment policy was exercised. [Glowz candidate receipt](evidence/glowz-candidate.log)

The separate Agent 1 operator candidate test passed. It uses the proposed context and draft RPCs directly under `authenticated`. The default decision function denies access. With explicit synthetic decisions, it verifies exact draft IDs/revisions, exact audit decision and operator IDs, and denial across pending/rejected applications, unrelated and revoked accounts, cross-feature requests and dual-role switches. Staff identities receive no operator rights by staff title. Agent 5 confirmed that business application review is scoped to business admission. A canonical vertical decision adapter, staff review permission, app context switch, private-data clearing and mounted same-record evidence remain open. Existing availability, booking, admission and commercial release gates remain in force. [Catalogue and resource log](evidence/hybrid-boundaries.log) · [Operator candidate log](evidence/operator-candidate.log)

```sh
node handover/agent-4/dec25-hybrid/hybrid-catalogue.cjs glowz
node handover/agent-4/dec25-hybrid/hybrid-catalogue.cjs gatherz
node --test handover/agent-4/dec25-hybrid/hybrid-boundaries.test.cjs handover/agent-4/dec25-hybrid/operator-candidate.test.cjs
```

Set `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` to the existing PostgreSQL 17.6 and Node `pg` paths. Recreate disposable fixtures after each run. Agent 2, before integrating, record the exact review and action-permission adapter revisions. Agent 5 can use `assertObservation` to check the IDs on each mounted surface and reject a cached prior-operator response during a switch. The test references future operator/Admin observations as a replay contract. Those interfaces have no mounted evidence in this packet.

## Goodies guest contributions

Reused the same three canonical pickup catalogue IDs on `9c5b9e57`. Two independent Chromium contexts signed in through local GoTrue and used the actual mounted Group order controls. The guest joined, added the exact SKU and saw the group items. The guest had no combined checkout control. The host reopened the group, saw both items and paid USD 5, including the USD 1 service fee. For each group, both items matched the canonical product, the database group pointed to the same order UUID, the host had one USD 5 ledger debit, and the guest wallet stayed at its original balance. Business Space REST, the Admin Orders RPC and PostgreSQL reconciled the order. This run exercised the mounted Buyer paths and API readbacks from the other roles. [Executed log](evidence/goodies-guest.log) · [Paired order receipts and screenshots](evidence/group-guest/)

Use the existing [pinned checkout build and service command](../dec25/README.md#mounted-goodies-pickup) with these additional environment settings before running the checkout replay.

```sh
export WANTISS_MOUNTED_GROUP_CHECKOUT=1 WANTISS_MOUNTED_GROUP_GUEST=1
```

Shared Bill, Help-pay contributor and card-payment recovery, own-driver mounted transitions, and the remaining moderation, cancellation and settlement controls require their own execution and receipts.

## Integrated and backend verification

- The exact Home correction is on main at `ad7fa00c`, and the complete current build check passed. The focused General test still found a separate approved-surface restoration failure. The combined General suite passed 21/22 with the current photo labels, chart aliases, gallery preservation and signing checks. `GeneralProductPresentation.tsx` restores to `6b7bf4c643602ddd0ab21f2d4e7291eacbe8b4b0` while the Group Buy guard expects `b335acf79765d523e975842ef8b4338533712e17`. Agent 2 and Agent 3 own the approved byte restoration. Admin passed its focused import test and hosted validation. [Consumer receipt](evidence/inventory-locked.log) · [Admin receipt](evidence/admin-general.log) · [Hosted build check](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51765599395)
- Stayz 0046, 0054, 0066, 0067 and 0081, Consumer Sticker 0051 and Admin General 0076 still apply forward in the isolated exact-revision copies. Consumer General 0075 needs integration reconciliation. Reuse the prior mounted evidence after the actual application commits land. [Patch state](evidence/integration-status.log)
- The rebased Agent 1 Merchant Manager candidate passed the seven lock-wait cases, including revocation, withdrawal, expiry and inventory changes. The voice candidate passed the metadata boundary, exact byte-limit value and rollback through PostgreSQL. The independent pinned Storage HTTP replay failed while Docker was starting a container. This check has no new HTTP upload or blob-cleanup result. Retain the distinction between a stored-metadata guard and an upload transport limit. [Merchant replay](evidence/merchant-market.log) · [Metadata guard](evidence/voice-metadata.log) · [HTTP attempt](evidence/voice-storage-http.log)

## Native and release

The completed Android preview OTA workflow requested and verified existing-scope replacement APK `457614d0-57ff-44c1-978a-d0a8fe6e4e9a` and published preview runtime `90c37eff9767eed6b5f7f596527730681c351e5b`. This was an independently observed workflow. The latest build-only development APK workflow is still the failed `51697398387`, where Gradle could not resolve the React Native Foojay `1.0.0` plugin marker. The release preview build and an isolated development APK serve different test purposes. The local runner has no authorized ADB devices, /dev/kvm or Xcode. Expo Simulators is a paid service and has no confirmed authorized available session. Use an authorized ARM64 device and development build, then prove the isolated Metro and backend path before signing in. Maestro, native microphone, permission and other installed checks remain blocked. [Preview OTA](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51765599421) · [Build-only failure](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51697398387)
