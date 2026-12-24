# Stayz merchant booking reads

[Consumer patch 0067](../patches/0067-consumer-stayz-merchant-booking-reads.patch) targets Consumer `9fd78b63cbad92af2c943e118517c469b7c2415a` and Admin reference `a46015c19e766df0032fc39fedf4541f18a809d9`. It applies independently and after Stayz patches 0054 and 0066. Scope is the existing Stayz Orders mount and the new merchant bookings component. Agent 2 owns application integration. No migration reservation.

The read-only hosted catalog found `stayz_merchant_booking_page`, `stayz_merchant_booking` and `stayz_admin_booking_page`. The earlier handover used the tracked repository inventory and did not have the hosted merchant booking read contract. Hosted `feature_orders` is absent. The Stayz Orders tab now uses the existing Stayz booking reads. Its booking mode leaves the independent listings inquiry for the Listings tab.

| Pillar | Existing contract and verified scope |
| --- | --- |
| Consumer Stayz | The existing buyer-owned `stayz_booking` checks the booking ID and current guest. The isolated replay used its current authorization and room formatting. Its deeper internal Buyer formatting used a synthetic projection for common identity and amount fields. |
| Business Space | Stayz workspace `WTX-BUSINESS-SPACE-V-44bb361ce741`. The existing server page and detail require authenticated workspace membership and use the exact property ownership join. The tab validates each page, preserves the raw timestamp and UUID cursor, and confirms detail identity against the selected booking and property. |
| Tiss Admin | The current staff booking page requires `ecosystem:view`. The isolated result matched the same booking UUID, property, room title, window, status, currency and amount. The application patch is limited to Business Space. |
| CMS | Loading, retry, paging and confirmed-empty labels are local presentation. Booking dates, price and room label, permission and status are operational data. The UI displays the exact selected booking without guest identity, special requests or payment controls. |

The existing server function returns up to 51 booking records. The extra record indicates a following page. The app uses the 50th visible row as the cursor and forwards the timestamp verbatim so microsecond precision is retained. A new page or workspace clears old booking details. Invalid responses offer read-only retry.

## Reproduce

Run [the read-only catalog query](stayz-booking-catalog.sql) with approved access. Store the returned JSON rows privately and set `WANTISS_STAYZ_BOOKING_CATALOG` to that file. The runner verifies the captured definitions and uses disposable PostgreSQL with synthetic reservations and users. Set `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, and `WANTISS_STAYZ_BOOKING_FIXTURE`. The browser can also use the [sanitized synthetic records](../evidence/stayz-merchant-bookings/isolated-bookings.json). Make Playwright resolvable and set `CHROMIUM`.

```bash
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/stayz-bookings-postgres.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_CANDIDATE" "$STAYZ_BOOKING_EXPORT" stayz-merchant-bookings
node handover/agent-5/dec24/stayz-bookings-mounted.cjs "$STAYZ_BOOKING_EXPORT" "$WANTISS_STAYZ_BOOKING_FIXTURE" "$STAYZ_BOOKING_EVIDENCE"
```

The isolated case verifies Garden Studio `10500000-0000-4000-8000-000000000001` and booking `00000000-0000-4000-8000-000000000952` across roles, 52 booking records over two pages, and foreign, anonymous, revoked merchant and revoked staff denial. The mounted Orders route passed malformed-read recovery, mismatched detail denial, exact total, paging and a delayed workspace response with zero legacy or mutation calls. [Mounted checks](../evidence/stayz-merchant-bookings/mounted.json) · [Synthetic booking](../evidence/stayz-merchant-bookings/stayz-merchant-booking.png) · [PostgreSQL results](../evidence/stayz-merchant-bookings/postgres.tap) · [Hosted catalog metadata](../evidence/stayz-merchant-bookings/hosted-catalog.json)

Agent 2 owns receipt and integrated verification. Merchant booking actions and Admin booking workflow acceptance remain separate. Availability patch 0066 still needs the hosted workspace and property-list adapters described in its handover.
