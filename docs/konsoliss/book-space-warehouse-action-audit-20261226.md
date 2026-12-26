# Konsoliss Book Space / Warehouse action audit — 2026-12-26
Scope: consumer Book Space (514 lines at audit), Checkout, Warehouse, standalone navigation, shared payment account, Admin warehouse operations, live RPC contracts and ownership policies. All work on main; no business policy values invented.

## Action register
| Surface/action | Destination/authority | Status |
|---|---|---|
| LCL/FCL, country/region, pickup/door | booking_config | Connected; unverified services gated |
| CBM, package dimensions, quantity, units, weight | booking_estimate + booking_preflight | Server validation; final native tests outstanding |
| cargo category, battery, value, address | booking_preflight | Connected; safety exceptions retained |
| terms/declaration checkbox | local consent then preflight | Binding terms persistence still missing |
| review | booking_preflight | Connected |
| continue checkout, wallet/card selection | checkout_preview + get_my_payment_methods | Read-only priced flow; no freight settlement |
| open Wallet, cash in, add card, refresh | shared CheckoutPaymentAccount | Existing provider flows; native return acceptance pending |
| pay freight | disabled | Atomic capacity, verified payment, entitlement creation missing |
| booking summary | unpaid summary | No fabricated booking |
| specialist review | booking_request_v2 | Exception only; no routine LCL staff requests |
| approved quote acknowledgment | customer_acknowledge_quote | Connected; paid conversion missing |
| my bookings/history/refresh | owner-filtered order/quote/rights/piece queries | Explicit owner filtering and identity reset added |
| booking details/payment history | owned order and financial event queries | New screen; no live paid orders to verify |
| declare goods | exact order warehouse form | Context retained; paid space and warehouse required |
| parcel details | exact piece warehouse details | Connected |
| legacy add tracking | customer_submit_piece_tracking | Connected; carrier proof still separate |
| support refund/alternative/claim | customer_request_service | Request only; automated financial resolution missing |
| supplier return | warehouse filtered to order | Connected |
| warehouse tabs/filters/search/sort/list refresh | warehouse_list | Local controls over owned paginated records |
| add package + courier search/selection | warehouse_register | Existing transactional intake; invalid capacity gated |
| check rates | published storage policy from warehouse_list | Existing page; service tariffs not approved |
| track + package back | owned package list and detail | Return to tracking fixed |
| verification/repack request | warehouse_request_service | Existing RPC; staff quote until tariffs configured |
| verification/repack cancel | warehouse_cancel_service | Existing RPC |
| verification/repack pay | warehouse_pay_service expected cents/version | New shared Wallet checkout and receipt; backend existing |
| storage information and pay | warehouse storage totals, warehouse_pay_storage | New checkout; expected due and paid-before guard |
| incoming cancel | warehouse_cancel_incoming | Existing RPC |
| return mode/address/submit | warehouse_request_return | Existing policy gating |
| return pay/cancel | warehouse_pay_return / cancel_return | New checkout; exact expected cents |
| collection code/show/copy | warehouse_collection_code | Existing ownership, expiry and storage gates |
| menu / back / purchase | standalone feature navigation | Existing menu; selected booking context now retained |
| package evidence | existing private photo RPC/storage | Approved photo-free consumer details retained; do not reinsert gallery without founder direction |
| admin receiving address, carrier verification, measurement, customs, services, return handoff, allocation | existing warehouse operations RPCs | Reviewed source; live physical verification not performed |

## Evidence and blockers
Consumer commits 753e505, 8e1f02d, f94492b, f3918df, 205ce73, 9f23c10, 74dcd26, baa8083, 019b75f, c2dd62b, 31d59d9, dd2b4ee, d86c992 and d64f535. Live counts at audit: zero verified routes, checkout-enabled routes, booking orders and configured warehouses. Warehouse pay RPCs already use ownership, locks, exact cents, wallet restriction checks and idempotent receipt returns. No production schema changes or operational rows written in this pass. New screens use existing shared checkout and existing settlement only; card payment for warehouse charges not authorized by current RPC. Practice warehouse uses existing isolated fixtures; no actual balance movement. Retained approved photo-free details. No homepage redesign.
CI run 51961197051: edge and settlement concurrency jobs passed; validation failed at Goodies CMS coverage. Run 51961197059 failed at Main homepage extraction/host regression before final feature acceptance. New warehouse host test added but not confirmed executed. Preview generator updated; actual Admin regenerated mirror and manifest pending. No full native acceptance. Do not mark production-ready.
Next: immutable binding terms, route capacity and transactional freight acquisition; safe provider payment and FCL conversion; independent rights, completion, D12/D25/D32 and refund settlement; actual carrier integration and automation, service rate configuration and CMS/native acceptance. Commercial activation requires verified real warehouse address, capacity/payload and provider agreements, approved service scope/terms and unresolved fee/refund/tolerance policies.
