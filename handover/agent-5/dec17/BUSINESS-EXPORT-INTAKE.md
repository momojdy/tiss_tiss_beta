# Business Space export request receipt

Consumer base `fd46eb1432246087a05e9a28b17a4efa6c36cc45`. Tiss Admin base `11899397750c6f3fa5348b8569856d30b2c0edaa`. [Consumer patch 0023](../patches/0023-consumer-business-export-intake-receipt.patch) is limited to the Security and Privacy export action, its existing workspace service and the matching content registry. [Admin patch 0024](../patches/0024-admin-business-export-intake-copy.patch) adds four presentation fields to the existing Account Studio registry. No migration required.

| Pillar | Operation and authority |
| --- | --- |
| Consumer | The export request applies to the current Business Space workspace. Buyer settings and personal preferences retain their own paths. |
| Business Space | Security and Privacy `WTX-BUSINESS-DISPATCH-V-88a762976370` → Download my data `WTX-BUSINESS-SPACE-V-db766fe60a33`. Pending, failed and received states are distinct. A confirmed receipt shows the exact request UUID as selectable text. A lost response is recoverable from the same requester-scoped row. The same mounted action reuses its UUID on retry and serializes presses. Switching account or workspace closes the old receipt scope. |
| Admin | The integrated Overview and Case drawer open the same UUID via `wantiss_admin_dashboard_snapshot('support')` under `support:view`. The existing snapshot is bounded. No new case type, reviewer role or status transition is introduced. |
| CMS and Supabase | `dictionary.account.vendor.businessspaceaccountscreens` manages the request description, pending text, unconfirmed retry text and received text. `settings_support_requests` remains the intake authority. Existing authenticated requester SELECT and INSERT policies apply. The reference, requester, exact submitted message and status are operational fields. The workspace reference is part of the intake message. A receipt confirms submission to Support. It grants no authority to disclose business records. |

`A5-SUPPORT-INTAKE-READ-01` uses synthetic request `00000000-0000-4000-8000-000000000801`, requester ending `0802`, and workspace ending `0806`. Both the service fixture and disposable PostgreSQL confirm the same UUID and workspace reference. PostgreSQL verified the insert returning its exact row, duplicate key protection, same-requester readback, foreign isolation, anonymous denial, permitted Admin access, and grant revocation. The source UI fixture verifies the receipt, duplicate press, managed retry and stale-account/workspace cleanup. The older Admin Chromium result remains tied to the earlier Admin intake readback. [Admin evidence](SUPPORT-REQUEST-READBACK.md) · [Sanitized execution](../evidence/business-export-intake.log)

Agent 3 can check receipt layout and authored locale values. Agent 4 can replay the same fixture across both mounted routes. `A5-EXPORT-01` still requires an approved dataset, reviewer authority, verified workspace eligibility, secure delivery and expiry. Those dependencies remain distinct from intake. [Existing founder decision record](../history/merchant-admin-authority-dec14.md)

## Reproduction

Set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to isolated copies at the pinned revisions with dependencies installed. Run from the Consumer handover checkout.

```bash
a5_handover="$PWD/handover/agent-5"
a5_consumer="$a5_handover/patches/0023-consumer-business-export-intake-receipt.patch"
a5_admin="$a5_handover/patches/0024-admin-business-export-intake-copy.patch"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_admin"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply "$a5_admin"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none "$a5_handover/dec17/business-export-intake.test.cjs" \
  "$a5_handover/dec17/support-request-drawer.test.cjs" "$a5_handover/dec17/support-request-authority.test.cjs"
(cd "$HOME_CONSUMER_ROOT" && node --test --test-isolation=none tests/goodies-workspace.test.cjs tests/goodies-settlement.test.cjs)
(cd "$HOME_CONSUMER_ROOT" && ./node_modules/.bin/tsc --noEmit && npm run lint)
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && bash "$a5_handover/scripts/admin-home-parity.sh")
```

The paired candidate is integrated at Consumer `c9954344256761e85985534962f994d084e7ff0b` and Admin `d58ba9d9a6ac58f251c0c5ed9e4513c509665994`. Agent 2 mounted the isolated workspace against real GoTrue and PostgREST, persisted one request, confirmed its reference and verified foreign read denial. [Mounted evidence](../../agent-2/evidence/dec17-business-export-intake.json)
