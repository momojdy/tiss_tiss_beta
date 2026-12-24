# December 24 QA checkpoint

| Repository | Tested revision |
| --- | --- |
| Consumer | `d1db96af4cc789432136c1f969f308575c34079f` |
| Tiss Admin | `e4959c62a76e1fd6b3f8071be0deb80500db98c7` |
| Consumer development APK | `635d7503df30b939b0768f5e6e9dd99b6c46fb50` |

The application files at the tested pair match the independently audited pair. The Consumer revision adds agent handovers. The supplied 82 local API cases, 36 message interactions, financial concurrency, General phase 4–8 and Admin CI receipts remain baseline evidence. This checkpoint runs the changed or outstanding cases below.

## Android and iOS

Agent 4 downloaded the [build-only artifact](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50859345257/artifacts/17464450699) and checked its ZIP and APK digests. The workflow verified the V2 signature. The debug development client is `com.wantiss.app.development`, ARM64-only, min API 24 and target API 36. The manifest disables OTA and contains no preview runtime fingerprint or bundled JS. Its backend is selected by the isolated Metro export. Use the same Consumer build revision, disposable Auth and database, a test account, and network rules that deny external providers. [Artifact metadata](evidence/android-artifact.json)

The [OTA run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50859345141) failed at the installed preview runtime check for the separate `com.wantiss.app` build after 46 preliminary tests passed. CI did not reach EAS Update. Agent 2 owns any new preview build and release authorization. [Workflow receipt](evidence/ota-runtime-guard.log)

The executor is x86_64 without usable KVM, an authorized ADB target, or an iOS Simulator. The smallest next step is an authorized disposable ARM64 Android device at API 24 or newer with USB debugging and access to isolated Metro. For iOS, use an authorized simulator or development device on macOS with a compatible development build. Recorded statuses are build verified, install blocked, native flows unexecuted. Reuse the [Maestro Buyer flow](../dec21/native/buyer-auth-appearance.maestro.yaml). [Native probe](evidence/native-target.log)

Reproduce from Consumer root. Install `androguard==4.1.3` in an isolated Python environment to inspect the artifact.

```sh
bash handover/agent-4/scripts/native-target-preflight.sh
python handover/agent-4/scripts/inspect-android-dev-artifact.py \
  development-artifact.zip 9fd4dfbf520b46d25f57a923abae5ef6f8db9f3984f35ae0ded30a41aa340364 \
  635d7503df30b939b0768f5e6e9dd99b6c46fb50 50859345257
```

## Isolated PostgreSQL

Run from the tested Consumer root with Node 24. Set `WANTISS_NATIVE_PG_BIN` to the directory containing PostgreSQL 17.6 binaries and `WANTISS_PG_CLIENT` to the installed `pg` package. Set `TMPDIR` to scratch storage with enough disk and a short path for the database socket. The first attempt hit the executor's overlay limit during database setup. The receipts below are the reruns with scratch storage in tmpfs. Each disposable suite exited 0.

| Executed command | Verified scope |
| --- | --- |
| `node handover/agent-1/dec24/chat.test.cjs` | Tracked quote, forwarding, per-viewer hides, voice and rollback suites. Negative isolated checks for group and merchant revocation, staff suspension, hidden objects and concurrent retries. The extra voice policy is an Agent 1 candidate. [Receipt](evidence/chat.pinned.log) |
| `node --test handover/agent-1/dec21/merchant.test.cjs` | Merchant ownership and locks under seven forced waits, recheck after revocation, arrival grants, publication and rollback. [Receipt](evidence/merchant.pinned.log) |
| `node --test handover/agent-1/dec21/preview.test.cjs` | Reproduced original resend after disable, then verified the staged session-bound and one-time delivery guard in isolation. [Receipt](evidence/preview.pinned.log) |
| `bash handover/agent-1/dec21/stayz-qa.sh` | Same nine property IDs across four SQL roles, authorized visibility, release withdrawal and cleanup. [Receipt](evidence/stayz-backend.pinned.log) |

These runs use synthetic identities and disposable databases. The expanded protected eight-schema capture and hosted upgrade comparison remain with Agent 1 and Agent 2. No production write, payment, real notification or release action occurred.

## Mounted verification and remaining acceptance

- Goodies Buyer passed all 12 existing Builder records on the mounted Store and Builder. Each of the four variations has three distinct stores. The checks use the original UI, offline Auth/REST fixtures, and the application's cart state. They verify disabled restaurants, unavailable controls, exact price and the selected Builder IDs. Three of those records also passed pickup and delivery scheduling, returning to ASAP and dismissing the group-order sheet while retaining the personal cart. [Cart receipt](evidence/goodies-cart-mounted.log) Order creation, provider effects, CMS publication and paired mounted readback of the nine canonical orders remain open. Existing isolated API evidence covers those backend records at its recorded revision. Reuse the nine fixture IDs and compare the API-generated order IDs for all roles within each disposable run. [Mounted receipt](evidence/goodies-builder-mounted.log) · [Original fulfillment receipt](../history/consumer-fulfillment.json)
- Stayz current main passed mounted Buyer, Business Space and Admin on property `10500000-0000-4000-8000-000000000001` against one socket-only PostgreSQL fixture with synthetic browser Auth. Staff withdrew it, Buyer could no longer discover it and its merchant reopened the same property. The stricter unchanged Close test reproduced `draft !== paused` on main with exit 1. Agent 5 patch 0046 passed with exit 0. Closing and advancing unchanged made zero saves and preserved the version. A real edit saved one draft to the same ID. Agent 2 should integrate the patch and repeat the strict run. [Paired main](evidence/stayz-integrated/stayz-mounted-results.json) · [Failing assertion](evidence/stayz-0046-baseline.log) · [Candidate](evidence/stayz-0046/stayz-mounted-results.json)
- Agent 1's Stayz deadline evidence remains pinned to its prior protected input. The deadline and membership/reviewer-lock candidates require reruns at the controlled integration revision. The current Buyer export also passed guest and room selection, minimum counts, restored values on reopening, the date-conflict case and withdrawn-inventory empty state. [Guest controls receipt](evidence/stayz-buyer-guests.log) Resubmission, archive and the full mounted lifecycle remain open. [Conflict receipt](evidence/stayz-buyer-conflict.log) Cancellation and payout cases await an approved policy. [Prior deadline receipt](../dec21/evidence/stayz-deadline.log)
- The mounted voice recorder/player passed browser microphone denial, expired playback signing with a second request for the same object, and stale-conversation rejection before signing. Native recording, playback and OS permissions remain open. The Admin and Consumer Sticker patches 0050/0051 apply forward and are absent at the paired source. Their cross-role acceptance is queued after integration, including Business Space sending and old-message retention. [Voice receipt](evidence/voice-component-mounted.log) · [Sticker patch checks](evidence/sticker-application.log)

Use the [browser reproduction commands](reproduce-browser.md). The [stable-ID manifest](acceptance.json) and [generated report](evidence/stable-id-report.json) pin the census references, evidence digests, control instances, three-record groups and the role pillars exercised. Candidate inputs carry separate digests and do not add main coverage. The current census lacks IDs for the shared voice controls. The component result points to its host and leaves the control IDs empty for Agent 2 to assign.

## Glowz and Gatherz prerequisites

Consumer `488626a7118f6f7d145139ad3d476a0c0be93c79`, Admin unchanged. The staged Glowz storage patch independently preserved per-account data and theme, ignored unowned legacy data, isolated transient guest state and contained delayed writes after account switch. The rerun used two synthetic account IDs. The isolated PostgreSQL preconditions passed valid, blocked and stale availability, overlapping ranges, revocation after a lock wait and concurrent last capacity. These suites precede authorized provider/organizer ownership and mounted booking or ticket issuance. [Client receipt](evidence/glowz-account.log) · [SQL receipt](evidence/vertical-preconditions.log)

In a disposable copy, apply Agent 1's [Glowz account patch](../../agent-1/dec21/glowz-account.patch) and install the locked dependencies. Run `bash handover/agent-4/scripts/replay-glowz-account-fixture.sh /path/to/consumer-copy` from the delivery repository. To replay the separate backend suite, set the native PostgreSQL variables above and run `node handover/agent-1/dec24/vertical.test.cjs`.

Keep the current demo records and placeholder removal register. For the service-provider and ticket queues, use the approved test states for this iteration, including valid versus stale or overlapping availability, owner versus unrelated or revoked account, and final-capacity contention. Exercise the existing preview controls with synthetic dates and accounts. For server fixture creation and actual booking/purchase acceptance, Agent 5 and Agent 2 need the approved workspace or explicit provider/organizer authority. Deposit, cancellation, refund and payout rules require their own approvals. [Agent 1 preconditions and authority decision](../../agent-1/dec24/README.md)

## Coordination

Agent 4 reserves only `handover/agent-4/`. Agent 2 should acknowledge repository receipt and record integration after the applicable candidate migrations and app changes have been reviewed. Agent 5 retains ownership of Stayz and Sticker candidates. Agent 3 retains approved visuals. This delivery records scoped verification. The application integration and work-package acceptance gates remain open.
