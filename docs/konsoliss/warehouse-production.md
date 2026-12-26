# Konsoliss warehouse operational contract

Applies to the consumer My packages and Tiss Admin > Konsoliss > Warehouse screens. Preserve the Konsoliss palette, typography and thin verification/repackaging icons.

## Launch configuration

- Publish the genuine receiving warehouse address, recipient and contact in Admin. No invented address is seeded; registration/address access requires active paid CBM. Paid booking checkout remains gated by the existing verified route and price requirements.
- Inspect carrier tracking, warehouse destination and ownership before confirming a package. Only record measured physical receipt after the receiving scan. No unverified package is authorized for stock.
- Verification and repacking are individually requested and quoted by active Super Admin. Scope and price are customer-visible. Wallet payment of the current quote version is required before work; cancellations of paid, unperformed requests refund exactly once to the same Wallet.
- Supplier return: USD 5 through 30 kg plus USD 0.15/kg above 30 kg (rounded to cents), plus verified shipping. A customer-arranged courier does not waive the service fee. Actual handover requires paid service and applicable shipping, cleared storage and genuine recorded evidence.
- Service and return availability is evaluated per piece. Loading one parcel does not prevent operations on another; unresolved older aggregate assignments remain blocked until reconciled, and staged/loaded pieces cannot be returned.
- Storage starts after 45 free days from measured receipt. Default USD 1 per measured CBM per full 24-hour chargeable period, minimum USD 0.05 per package/day. Active Super Admin can change rates prospectively, pause charging globally, and document customer-caused delay or waive unpaid fees. No customer-caused hold means no accrual. Wantiss-caused delays must not be charged; paid returns waiting for Wantiss handover pause accrual. The customer explicitly pays the server-calculated due balance from Wallet, never by automatic debit. Unpaid balance blocks stage/handover. New rates do not alter already earned fees.

## Package evidence and notifications

Choose or take a real warehouse photo, compress it to JPEG (maximum 5 MiB), reserve the correct piece and stage, transfer to private Storage, and publish only after server validation. Retry a pending publication or discard the incomplete reservation and object through the Storage API. Only the owner sees published photos through short-lived signed URLs; unpublished evidence is not visible to customers. Do not include unnecessary personal information in photos.

The database transaction emits deduplicated owner/staff inbox notifications and the scheduled storage reminder handles eligible packages. Tap notices to open the exact package; staff notices remain outside the customer inbox. These are in-app notifications, not a remote push-delivery integration.

## Verification

- Consumer: `npm run test:konsoliss` and `node --test tests/konsoliss-warehouse-operations.test.cjs`.
- Admin: `npm run test:konsoliss` and `node --test tests/konsoliss-warehouse-media.test.cjs`.
- Migrations: `20261226072729_konsoliss_warehouse_paid_services_storage_photos_notifications.sql` and `20261226073331_konsoliss_warehouse_independent_piece_operations.sql`.
- The latest comprehensive production-database verification is `warehouse-production-rollback-test.sql`. Execute as an authorized operator in a single transaction; verify every assertion and rollback. It creates only ephemeral fixtures and never performs external charges or uploads. Earlier migration-era tests are historical and may assume pre-quote behavior.
- Before accepting real stock: confirm the real address and routes, then complete a controlled native-device evidence capture/upload, owned customer signed download, inbox deep link, and full paid journey. Never create or retain fictitious customer stock or actual test debits.
