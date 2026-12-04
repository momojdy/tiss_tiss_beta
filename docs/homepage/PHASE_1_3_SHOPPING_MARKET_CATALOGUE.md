# Phase 1.3 — Backend-supported shopping countries

Date: 2026-12-05 (Asia/Manila). Founder approved exactly: Haïti, Dominican Republic, Philippines, USA, Canada. Country-only granularity was approved in Phase 1.1. This is approval of the shopping-country catalogue, NOT commercial release, payment coverage, delivery, merchant admission, default country or customer preference. Follow [1.2 selector](PHASE_1_2_COUNTRY_SELECTOR.md), [0.6 shared data architecture](PHASE_0_6_SHARED_DATA_ARCHITECTURE.md), [0.7 release architecture](PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md), and the permanent consumer/admin/vendor coordination rule. Stop before 1.4.

## Approved catalogue

| Country code | Display name | Display order |
| --- | --- | --- |
| HT | Haïti | 10 |
| DO | Dominican Republic | 20 |
| PH | Philippines | 30 |
| US | USA | 40 |
| CA | Canada | 50 |

Technical decisions: preserve founder's supplied order and labels, use server-generated stable UUID market IDs with unique country codes, and a read-only listed-country projection. No country is selected by default. No inferred region, GPS, delivery address, currency, merchant coverage or implicit new feature authorization. No additional country was invented.

## Coordinated implementation and source of truth

Prior live metadata and both repository inventories showed no existing shopping-market registry. The existing country-reference lists and account region are not commercial eligibility sources. Applied additive migration [20261204182451_wantiss_shopping_market_catalogue.sql](../../supabase/migrations/20261204182451_wantiss_shopping_market_catalogue.sql) to the existing shared Supabase project ycbirmgppwavorwudlrv, with the actual server-generated migration version recorded in both repositories. No other table, policy, RPC, data, dependency, Edge Function, application release or feature availability changed.

| Surface | Actual changes |
| --- | --- |
| Consumer | [67dc0bc](https://github.com/momojdy/tiss_tiss_beta/commit/67dc0bc88f11e6f6776dc7a4fd32b35b910d6874): MarketCatalogue.ts and ConnectedMarketEntry.tsx read the live table through the existing authenticated client only when the selector opens. Existing root changes only its import to connected entry; original pin, Home host callbacks, selector markup, colors, and layout remain unchanged. |
| Admin | [3fb5363](https://github.com/momojdy/tiss-admin/commit/3fb5363a82ce749b535c24f4b26246432442efc8): same catalogue adapter, same connected wrapper apart from client import, existing preview uses it when interactive. Edit mode remains disabled. No market editor or mutation permission added prematurely. |
| Vendor / Business Space | Reviewed existing business country/city/address and service coverage contracts again. Confirmed BusinessSpaceScreen and BusinessSpaceShared blobs unchanged. Shared catalogue is available read-only to authenticated roles, including vendor accounts; customer browsing country must not modify merchant-owned location or delivery coverage. No vendor runtime edit necessary in this package. Vendor admission/market eligibility and administrative controls remain scoped to 1.7/1.9. |
| Supabase | Single table public.wantiss_shopping_markets, primary UUID, unique uppercase two-letter country_code, bounded trimmed display_name, unique nonnegative sort_order, is_listed default false. Five approved rows listed. RLS on; explicit revoke all from PUBLIC, anon, authenticated, SELECT grant to authenticated only, listed-row SELECT policy. No write policies or client mutation API, no SECURITY DEFINER. Staff and merchants do not gain mutation authority merely by reading. |

The two migration files are identical and correspond to the live migration history; this is one shared migration, not two separate database executions. Read query selects market_id,country_code,display_name, filters is_listed=true, orders by sort_order and country_code, and bounds results at 251 to detect overflow above 250. The parser rejects malformed records, invalid UUID/code format, blank/padded/oversize labels, duplicate UUID/country codes or oversized arrays. Empty successful result remains empty; an error never falls back to account countries or hard-coded markets. No selection state/handler passed; rows remain disabled and unselected until Phase 1.4. The read is bounded to 10 seconds, cancels on close/unmount, ignores late completions, and fetches fresh on reopen. No persistent catalogue cache; no customer, region, GPS, delivery or merchant mutation. Timeout and list bound are technical safeguards, not business rules.

## Actual database and source verification

- Live migration history returned version 20261204182451, name wantiss_shopping_market_catalogue and exact statements; committed statements read from that history. Confirmed exactly the five approved records and no additional market rows.
- RLS enabled, single listed-row SELECT policy to authenticated. Ran the exact catalogue SELECT under SET LOCAL ROLE authenticated inside a read-only verification transaction; returned all five ordered market IDs/codes/names. Under SET LOCAL ROLE anon the SELECT failed with PostgreSQL 42501 permission denied. Both client roles denied INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER; authenticated granted SELECT only, anon denied SELECT. No destructive/write probes attempted.
- Supabase security advisor returned five overall notices, none specific to wantiss_shopping_markets. This is not a global security clearance; other findings not modified. See [Security Advisor](https://supabase.com/dashboard/project/ycbirmgppwavorwudlrv/advisors/security).
- Verified exact matching Git blobs for both catalogue adapters, both migration files and existing selector components, and the original selector blob is unchanged. Vendor host/shared blobs unchanged. Old snapshot and navigation/gesture assertions retained, with only authorized import/new module fingerprints updated. Eight new catalogue tests per repository exercise actual compiled adapter with synthetic read-only transport, empty and malformed/duplicate/oversized result handling, exact read/filter/order/limit, errors/abort, successful load, close cancellation, independent reopen, timeout and late result suppression. Paired admin CI also checks source/migration parity. No synthetic data included in actual runtime catalogue.
- [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47397993389): homepage/host/selector/catalogue tests SUCCESS; Konsoliss tests SUCCESS; TypeScript SUCCESS; web export SUCCESS.
- [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47398014540): entry parity/selector/catalogue tests SUCCESS; TypeScript SUCCESS; Goodies permissions/CMS/settlement tests SUCCESS; Android export SUCCESS; iOS export SUCCESS; Konsoliss isolated integration SUCCESS. Statuses observed at documentation checkpoint; any unfinished jobs are not claimed as passing. [Broader consumer Expo CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47397993403) also triggered; earlier unrelated Expo Doctor package patch mismatches and Services browser harness issue remain out of scope.
- No signed-in physical-device or browser selector screenshot, real authenticated client HTTP journey or native assistive-technology acceptance test executed. Live SQL role read and mocked client tests are separate evidence, not installed app UAT. Existing 1.2 English copy remains; market labels use founder wording. No application/Edge deployment, real payments or other business changes. Only authorized additive catalogue migration was applied live.

## Next founder decision / stop boundary

Phase 1.3 catalogue retrieval implemented. The default/effective shopping country for users without an explicit saved choice is still unapproved. Ask founder before Phase 1.4: leave unset until explicit manual selection, or establish an explicitly approved default country. Do not infer from GPS, existing account region or a database display order. Selection/confirmation, preference persistence, session synchronization, eligibility enforcement and admin mutations belong to 1.4–1.9. Stop here.
