# Konsoliss warehouse operational contract

Applies to the consumer My packages and Tiss Admin > Konsoliss > Warehouse screens. Preserve the Konsoliss palette, typography and thin verification/repackaging icons.

## Launch configuration

- Publish the genuine receiving warehouse address, recipient and contact in Admin. No invented address is seeded; registration/address access requires active paid CBM. Paid booking checkout remains gated by the existing verified route and price requirements.
- Inspect carrier tracking, warehouse destination and ownership before confirming a package. Only record measured physical receipt after the receiving scan. No unverified package is authorized for stock.
- Verification and repacking are individually requested and quoted by active Super Admin. Scope and price are customer-visible. Wallet payment of the current quote version is required before work; cancellations of paid, unperformed requests refund exactly once to the same Wallet.
- Supplier return: USD 5 through 30 kg plus USD 0.15/kg above 30 kg (rounded to cents), plus verified shipping. Payment required before release, even if you use your own courier. Actual handover requires paid service and applicable shipping, cleared storage and genuine recorded evidence.
- Service and return availability is evaluated per piece. Loading one parcel does not prevent operations on another; unresolved older aggregate assignments remain blocked until reconciled, and staged/loaded pieces cannot be returned.
- Storage starts after 45 free days from measured receipt. Default USD 1 per measured CBM per full 24-hour chargeable period, minimum USD 0.05 per package/day. Active Super Admin can change rates prospectively, pause charging globally, and document customer-caused delay or waive unpaid fees. No customer-caused hold means no accrual. Wantiss-caused delays must not be charged; paid returns waiting for Wantiss handover pause accrual. The customer explicitly pays the server-calculated due balance from Wallet, never by automatic debit. Unpaid balance blocks stage/handover. New rates do not alter already earned fees.

## Supplier return pickup

- Configure the real warehouse receiving address, plus pickup contact, hours and collection-code validity in Tiss Admin → Konsoliss → Warehouse operations → Supplier returns. The default validity is 72 hours (editable 1–168 hours). An own-courier request cannot be paid without configured pickup details and recorded receipt identity.
- Own courier: the customer requests a return, receives the automatic weight-based handling quote, pays with Wallet, and settles any applicable storage balance. The customer pays their courier outside Wantiss; do not collect a duplicate shipping fee. Staff prepare the parcel only after the applicable balances are cleared. The customer receives an in-app readiness notice and can open the private one-time collection QR/code, collection hours, contact and warehouse address on the parcel details page. They share the code with their designated prepaid courier.
- Staff input/scan the parcel's actual receiving barcode and the customer's collection code, enter courier name and prepaid waybill, then confirm physical handover. A USB/Bluetooth keyboard-wedge scanner or manual input can be used; a native camera scanner is not required. The server checks ownership, receipt identity, paid ledger, outstanding storage, code expiration and single use, then atomically marks the parcel released and consumes the code. A lost/expired code is replaced by staff, invalidating the original. Codes never appear in admin listings or notifications.
- Wantiss-arranged shipping is initially unavailable. Admin may activate it once the service is ready. Customers then supply the return destination, staff quote shipping, and the customer pays the full quote before release. Turning it off blocks new requests, new quotes and unpaid quotes being paid; already paid returns remain fulfillable.
- In the shared development preview, reset an older test session if the ready-for-collection sample is absent. Use the customer-visible test code and the test receipt barcode shown in Admin; no real payments or handovers occur. All live gates remain enforced.

## Package evidence and notifications

Package photos have been removed from the customer, staff and content-editor warehouse workflow. Neither routine receiving, verification, repacking nor dispatch/return requires photographing a package. Retain verified carrier/receipt, weight, dimensions, written inspection notes and handover evidence in the existing audit records. Package lists use a generic parcel icon, not warehouse pictures. No new quotes should promise package photos. Existing private photo records and access safeguards are retained for historical evidence and any existing contractual commitments; they are not displayed or uploaded through the current warehouse screens.

The database transaction emits deduplicated owner/staff inbox notifications and the scheduled storage reminder handles eligible packages. Tap notices to open the exact package; staff notices remain outside the customer inbox. These are in-app notifications, not a remote push-delivery integration.

## Verification

- Consumer: `npm run test:konsoliss` and `node --test tests/konsoliss-warehouse-operations.test.cjs`.
- Admin: `npm run test:konsoliss` and `node --test tests/konsoliss-warehouse-media.test.cjs`.
- Migrations: `20261226072729_konsoliss_warehouse_paid_services_storage_photos_notifications.sql` and `20261226073331_konsoliss_warehouse_independent_piece_operations.sql`.
- The latest comprehensive production-database verification is `warehouse-production-rollback-test.sql`. Execute as an authorized operator in a single transaction; verify every assertion and rollback. It creates only ephemeral fixtures and never performs external charges or uploads. Earlier migration-era tests are historical and may assume pre-quote behavior.
- Before accepting real stock: confirm the real address and routes, then complete a controlled native-device receiving/barcode scan, collection-code and inbox deep-link checks, and full paid journey. Never create or retain fictitious customer stock or actual test debits.

## Development warehouse preview

In Expo Go development, the existing Konsoliss demo flag enables an isolated sample warehouse. Opening My packages normally starts the sample preview; notification deep links default to real owned packages. Long-press the My packages title to switch between live and shared test records when the demo flag is enabled. Staff test actions and reset are in Tiss Admin; ordinary customer navigation is identical to live mode. Preview fees never debit Wallet, and the preview never registers shipments or calls warehouse/evidence RPCs. Set `EXPO_PUBLIC_KONSOLISS_DEMO=0` to disable the entire demo mode or `=1` to explicitly enable it for an internal preview. A normal release with no demo flag stays live-only. The content hook assigns a unique realtime topic per effect so home and warehouse can mount together and remount during asynchronous cleanup.

### Cross-app warehouse test workspace
- The consumer's existing development/demo gate opens shared test records by default for authenticated users; release builds without the demo flag use live records only. Long-press the My packages title to switch to the live list; the signature menu is identical to the homepage.
- In Tiss Admin, go to Konsoliss → Warehouse operations → Test warehouse and choose the customer session by UUID. Open My packages in the signed-in development app first if the session does not exist. Admin actions are reflected on the customer device within approximately four seconds while the screen is active. Admin can reset only that test session.
- Test data is stored in an isolated private Supabase table with owner and active-super-admin access, optimistic versioning, preview-only identifiers and bounded data. Test payments, inventory, and carrier evidence are simulated. No live Wallet, booking, shipment, signed evidence or push/inbox notification is created. The live registration and release gates are unchanged.
- Content Editor → Konsoliss provides source-synchronized fixture-only phone previews for My packages, Carrier information and Package details. Its stripe takes the published light/dark notification indicator from Feature Color Palette → Konsoliss; no independent stripe color is stored. The fallback is the existing homepage burgundy (#A90E02).
- All enabled carrier names come from the warehouse catalogue. In the picker, official website icons use fixed carrier domains and a readable initials fallback if an icon is unreachable. The picker searches English, code and Chinese aliases; carrier verification still uses the existing staff-verified process.
- Run both repositories' `npm run test:konsoliss`. The database rollback check is `supabase/preview-warehouse-rollback-test.sql`; it does not retain test rows.
