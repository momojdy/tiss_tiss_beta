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

## Coordination

Agent 4 reserves only `handover/agent-4/`. Agent 2 should acknowledge repository receipt and record integration after the applicable candidate migrations and app changes have been reviewed. Agent 5 retains ownership of Stayz and Sticker candidates. Agent 3 retains approved visuals. This delivery records scoped verification. The application integration and work-package acceptance gates remain open.
