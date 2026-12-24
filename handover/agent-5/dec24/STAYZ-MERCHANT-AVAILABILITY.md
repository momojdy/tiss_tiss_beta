# Stayz merchant availability

[Consumer patch 0066](../patches/0066-consumer-stayz-property-availability.patch) targets Consumer `046000b975c89bf615569092521e42f02d6a3597`. Admin reference is `a46015c19e766df0032fc39fedf4541f18a809d9`. The patch applies on its own and after the pending Stayz property-state filter patch 0054. Agent 5 scope is the availability component and its mount inside the existing Stayz listing row. Agent 2 owns source integration. No migration reservation.

Business Space shows reported unavailable overnight dates by month for published listings. A merchant can look up busy hours for any valid date, including a day with hourly activity and no unavailable overnight date. Each read first confirms the exact published property in the merchant workspace. Loading, failed reads and confirmed empty reports have separate states. Changing property or workspace discards late results.

| Pillar | Contract and scope |
| --- | --- |
| Consumer Stayz | Guest discovery and property availability use the existing `stayz_unavailable_listings`, `stayz_unavailable_dates` and `stayz_busy_hours`. A confirmed day-use reservation excluded the same property from a dated guest search in isolated SQL. |
| Business Space | Stayz workspace `WTX-BUSINESS-SPACE-V-44bb361ce741` and listings `WTX-BUSINESS-SPACE-V-9b869072f8f6-2`. The patch checks `wantiss_stayz_vendor_workspace_v1` against the current owner or admin workspace before the availability read. Foreign and revoked access fail that workspace check. The current availability functions expose published-property date and hour summaries to authenticated callers. Private reservation details need their own authorization. |
| Tiss Admin | The existing Properties review record matched the same property UUID and title. The isolated staff actor's availability result matched Buyer and merchant. There is no new staff control or Admin application patch in this batch. |
| CMS | Titles, state labels and availability explanations use local presentation copy. The selected property, date and hour evidence, publication and permissions remain canonical Stayz data. |

## Replay

Use Agent 1’s local PostgreSQL runner and Agent 4’s nine-property fixture. Run [the read-only catalog query](stayz-availability-catalog.sql) through the approved Wantiss Supabase connection and save the returned JSON rows privately as `WANTISS_STAYZ_AVAILABILITY_CATALOG`. The runner verifies all four fingerprints before executing the current bodies in a disposable local database. Set `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, and `WANTISS_STAYZ_AVAILABILITY_FIXTURE` to capture the synthetic SQL output. The archived synthetic JSON can directly drive the browser replay. In the mounted suite, provide a resolvable Playwright installation and `CHROMIUM`. The browser runs the actual Business Space Stayz `FeaturePage` and uses intercepted workspace and occupancy responses from the isolated records.

```bash
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/stayz-availability-postgres.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_CANDIDATE" "$STAYZ_AVAILABILITY_EXPORT" stayz-merchant-availability
node handover/agent-5/dec24/stayz-availability-mounted.cjs "$STAYZ_AVAILABILITY_EXPORT" "$WANTISS_STAYZ_AVAILABILITY_FIXTURE" "$STAYZ_AVAILABILITY_EVIDENCE"
```

Garden Studio `10500000-0000-4000-8000-000000000001` had matching overnight dates and busy hours across three roles. The current hosted read bodies differ from the earlier tracked migration. The replay verified property-local hours, a reported full-day block, day-use activity without an overnight block, next-day hours, cancelled exclusion, configured room-type behavior and denial for a withdrawn property. Chromium verified malformed-read recovery, exact hours, a confirmed empty report, a separate property and a delayed read after a workspace switch. Nine existing Stayz tests and Consumer TypeScript passed. The shared marketplace screen has the same 51 existing lint warnings on the baseline and candidate. [Browser result](../evidence/stayz-availability/mounted.json) · [Rendered availability](../evidence/stayz-availability/merchant-availability-hours.png) · [SQL replay](../evidence/stayz-availability/postgres.tap) · [Catalog metadata](../evidence/stayz-availability/hosted-catalog.json)

The hosted catalog returned the four availability functions and no public merchant workspace or property list adapter. Agent 1 and Agent 2 must reconcile the tracked workspace and discovery migrations, then verify the exact privileges and manager locks before hosted use. Agent 2 owns retrieval acknowledgment and integrated-revision verification. The subsequent merchant reservation read is in the [Stayz booking handover](STAYZ-MERCHANT-BOOKINGS.md). Calendar writes require their own approved scope. Installed-device acceptance is pending.
