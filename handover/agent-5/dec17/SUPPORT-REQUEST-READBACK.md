# Admin Support request readback

Consumer `a64e33bb1aa0671e5875aa29603efe51519f296d`. Tiss Admin `2cff704595177eff066c71929a50bc38fee66ab9`. Patch 0019 is limited to the Overview support card and `CaseDrawer` in `ApplicationDrawers.tsx`. Agent 2 owns controlled integration. No shared navigation or schema changes are required.

Overview opens the existing `case` drawer with the exact request UUID for staff with `support:view`. The drawer reloads the request from `wantiss_admin_dashboard_snapshot('support')`, enforces the current staff scope, and displays the returned status, subject, requester, submitted date and message. Loading, a failed read and an unavailable request have separate states. Resolved and closed cases stay out of the open attention card. The prior application-queue link is corrected without adding a new Admin screen. [Agent 2 drawer census `WTX-ADMIN-DRAWERS-A-03dece401621`](../../../docs/production-readiness/WP02_ADMIN_DRAWER_RECONCILIATION.json)

`A5-SUPPORT-INTAKE-READ-01` joins synthetic intake `00000000-0000-4000-8000-000000000801` to the exact request shown in the drawer fixture. Disposable PostgreSQL verified merchant owner intake, foreign-account isolation, anonymous denial, active support read, denial with an operations-only grant for this endpoint, and revoked support denial. The existing snapshot returns a recent bounded list. Requests absent from it show as unavailable in the current snapshot. [Snapshot contract](../../../supabase/migrations/20261101073830_business_application_business_link_and_verification_state.sql#L315)

The signed-in drawer offers read-only intake review. Assignment, status changes and export fulfilment need their corresponding approved authority and dedicated acceptance. The generic support snapshot establishes intake visibility. Agent 4 can mount the existing Overview entry with this same isolated request and verify back navigation, permission changes and failed-read recovery. [Merchant authority map](../../agent-1/dec17/merchant/AUTHORITY.md)

## Reproduction

Use isolated pinned checkouts with Admin locked dependencies installed. Run from Consumer with `ADMIN` set to the pinned Admin checkout.

```bash
candidate="$PWD/handover/agent-5/patches/0019-admin-support-request-readback.patch"
git -C "$ADMIN" apply --check --whitespace=error "$candidate"
git -C "$ADMIN" apply "$candidate"
HOME_CONSUMER_ROOT="$PWD" TISS_ADMIN_ROOT="$ADMIN" \
  WANTISS_PGLITE_MODULE="$ADMIN/node_modules/@electric-sql/pglite" node --test --test-isolation=none \
  handover/agent-5/dec17/support-request-drawer.test.cjs \
  handover/agent-5/dec17/support-request-authority.test.cjs
(cd "$ADMIN" && node --test --test-isolation=none tests/goodies-admin-recovery.test.cjs tests/access.test.cjs)
npm --prefix "$ADMIN" run test:auth
npm --prefix "$ADMIN" run typecheck
```

The candidate passed five source rendering checks, one disposable PostgreSQL authority check, Admin TypeScript and 55 access, recovery and auth regressions. [Execution log](../evidence/support-request-readback.log)
