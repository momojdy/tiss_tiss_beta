# Stayz Admin booking readback

[Admin patch 0081](../patches/0081-admin-stayz-booking-readback.patch) connects the existing Ecosystem → Stays → Bookings workspace to `stayz_admin_booking_page`. The baseline used the generic invoice module and never called the Stayz booking reader. The updated route uses the staff-scoped page for booking rows and the existing projection for inline details. It removes unrelated invoice counters from that tab.

| Pillar | Canonical authority |
| --- | --- |
| Admin | The existing workspace dispatch `WTX-ADMIN-HOST-A-5bdefa9676e0` and module selector `WTX-WORKSPACE-A-bb80bc035bf6` open Bookings. The mounted page requires the current staff member’s `ecosystem:view` grant. It clears rows when the staff account or page changes, and ignores outdated responses. A failed read offers retry. |
| Business Space | The previously delivered [0067](../dec24/STAYZ-MERCHANT-BOOKINGS.md) uses the merchant booking page and detail for the existing Stayz Orders path. Its workspace membership and property scope remain authoritative. Admin 0081 can integrate independently. |
| Buyer | The published Buyer path continues to use the existing buyer-owned `stayz_booking` read. The native replay compared the same booking, property, room, USD amount, dates and status across the three roles. |
| Supabase | The audited staff page returns 51 rows with the last row indicating continuation. Admin displays 50 and forwards the 50th row's original timestamp and UUID as the next cursor. The staff role can see bookings from both synthetic workspaces. Merchant visibility remains workspace-scoped. |
| CMS | Loading, error, empty, retry, paging and time-zone wording are presentation candidates. Title, booking and property references, workspace, date, amount and status come from the booking record. Special requests, refund information and change metadata are outside this interface. |

Consumer source reference `e225420eb247bb0c345c94a1d634f0a6e361d723`. Exact Admin base `125c54b151617f8c47b25a40956e88ff898afde0`. The patch reserves no migrations. Calendar mutations, cancellations, refunds, payment and payout actions require their separate approved authority.

## Results

- Disposable PostgreSQL reused Agent 4’s Garden Studio property `10500000-0000-4000-8000-000000000001` and booking `00000000-0000-4000-8000-000000000952`. Buyer, merchant and staff returned the same confirmed booking, room, dates and USD 99.50 total. The merchant retrieved 52 bookings across two pages. The staff role retrieved 53 across two pages, including its authorized view of a foreign merchant’s booking. The native server checks denied foreign merchant access, anonymous calls, an ungranted staff member and a revoked staff grant. [Native run](../evidence/dec25-stayz-admin-booking/native.tap)
- Mounted Chromium tested the real Admin workspace route. The baseline reproduced the generic module. The candidate verified the same booking, rejected duplicate rows, retained the raw microsecond cursor, cleared expanded details on navigation, ignored an old staff response and hid the list after access was revoked. The fixture read no generic or write endpoints. [Baseline](../evidence/dec25-stayz-admin-booking/mounted-baseline.log) · [Mounted result](../evidence/dec25-stayz-admin-booking/mounted.json) · [Screen capture](../evidence/dec25-stayz-admin-booking/stayz-admin-booking.png)
- Admin TypeScript and all eight existing Stayz review checks passed. The browser used Admin’s pinned Expo 58.0.26. The exact current native installed revision remains for Agent 4 after source integration. [Static checks](../evidence/dec25-stayz-admin-booking/static.log) · [Stayz tests](../evidence/dec25-stayz-admin-booking/stayz-focused.tap)

## Reproduce

Use a detached Tiss Admin checkout at the recorded base and the existing verified booking contract capture described in [0067](../dec24/STAYZ-MERCHANT-BOOKINGS.md). Set `WANTISS_STAYZ_BOOKING_CATALOG`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, `TISS_ADMIN_ROOT`, `NODE_PATH`, `CHROMIUM` and test output paths. Run from the Consumer repository root. The Browser replay can use the supplied synthetic Admin bookings instead of repeating the PostgreSQL setup.

```bash
packet="$PWD/handover/agent-5"
git -C "$TISS_ADMIN_ROOT" apply --whitespace=error "$packet"/patches/0081-*.patch
export WANTISS_STAYZ_ADMIN_BOOKING_FIXTURE="$RESULTS/synthetic-admin-bookings.json"
node --test --test-isolation=none --test-reporter=tap "$packet/dec24/stayz-bookings-postgres.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$ADMIN_EXPORT" stayz-admin-bookings
node "$packet/dec25/stayz-admin-booking-mounted.cjs" "$ADMIN_EXPORT" "$WANTISS_STAYZ_ADMIN_BOOKING_FIXTURE" "$RESULTS"
```

Use an untouched Admin export and append `--baseline` to reproduce the generic module. Source integration and exact-main verification remain pending. The scoped source reservation is released.
