# Master placeholder removal register

The December 17 fixture additions include nine isolated Goodies fulfilment examples, synthetic Creator and Wallet records, the temporary Moment test clip and local Cash In, remittance and Utility examples. Keep test media outside shipping assets and retain approved Konsoliss artwork. [Fixture classifications and cleanup](../../handover/agent-4/manifests/placeholder-register.delta.json)

## Addendum 01

| ID | Fixture | Scope and cleanup |
| --- | --- | --- |
| PALETTE-TEST-01 | `tests/feature-palettes.test.cjs` generated HEX and mode cases | Runs under Node only. Constructs documents in memory. |
| PALETTE-TEST-02 | Tiss Admin `tests/backend/feature-palettes.cjs` synthetic users, staff grants, several palette versions | PGlite in-process only. Closes the database after verification. |
| PALETTE-TEST-03 | Chromium verification fixture and PNGs | Loopback-only temporary bundle under `/tmp/wantiss-visual`, with isolated sample notification rows and test palette `#363570`. Excluded from both app bundles and Supabase; PNGs are retained as evidence. |
| PALETTE-PREVIEW-01 | Admin editor preview count of 1 | View-only props passed directly to shared renderers. Never creates a message, notification, CMS draft, or operational record. |

## WP-02 browser fixtures

The Admin Customers and Permissions runners seed synthetic staff, grants and same-name profiles in disposable PostgreSQL. Real Auth and PostgREST scope the reads. The cluster is removed by the runner. Screenshot hashes and the earlier failure are documented. [Customers evidence](WP02_ADMIN_CUSTOMERS_VERIFICATION.json) · [Permissions evidence](WP02_ADMIN_PERMISSIONS_VERIFICATION.json)

| ID | Fixture | Scope and cleanup |
| --- | --- | --- |
| WTX-CENSUS-TEST-01 | `scripts/check-auth-census-browser.cjs` synthetic email, credential rejection and recovery acknowledgement | Isolated Chromium and loopback static export. HTTP responses are intercepted inside the test. No account, recovery email, or remote database record is created. Keep the runner and evidence outside application bundles. |
| WTX-CENSUS-TEST-02 | Existing isolated Home and storefront entry files and browser-only offline client configuration | Disposable Expo web exports with external traffic blocked. The synthetic storefront catalogue and gestures do not create application records. Preserve the verification scripts and remove disposable exports with the test workspace. |
| WTX-CENSUS-TEST-03 | Existing local cart examples and `home-design-preview-entry.tsx.txt` | Disposable export and isolated catalogue matching. The cart walk adds local preview rows and does not create real orders, payments or profiles. The cart walk script and PNG evidence are retained in the evidence bundle. |
| WTX-CENSUS-TEST-04 | `scripts/check-auth-census-browser.cjs` synthetic merchant, owned business and membership responses | Loopback export with intercepted Auth and PostgREST. The empty-membership case only records a synthetic creation request. No account, business record or operational data persists. The fixture lives in the standalone runner, outside the app bundle. |
| WTX-CENSUS-TEST-05 | December 12 membership, Wishlist and voucher browser evidence | The portable Agent 2 archive contains two temporary Expo fixture entries, blocked external networking and synthetic local preview records. Retain the fixtures and reported screenshots outside shipping bundles. Dispose of the temporary exports after local reproduction. [Evidence index](WP02_PREVIEW_FOUNDATIONS_VERIFICATION.json) |
| WTX-CENSUS-TEST-06 | Wallet group and Business Space Promotions | The dedicated Wallet entry and local API runners seed synthetic accounts, balances, rates and offers. Test teardown removes the cluster. Keep the entry and screenshots outside shipping bundles. [Wallet check](WP02_WALLET_GROUP_VERIFICATION.json) · [Promotions check](WP02_BUSINESS_PROMOTIONS_VERIFICATION.json) |
| WTX-CENSUS-TEST-07 | Business Space Auth security and data request | Disposable Auth accounts and support rows exercise TOTP and a workspace export request. The browser screenshot is captured after the enrollment sheet closes. Keep authenticator seeds and OTP values out of retained evidence. Local teardown removes the database. [Security evidence](WP02_BUSINESS_SECURITY_VERIFICATION.json) |
| WTX-CENSUS-TEST-08 | Vendor QR rotation and workspace guards | The isolated QR schema supports tracked migration functions and synthetic shops. Only state and assertion results are retained. Tokens stay in disposable test memory and the local database is removed at teardown. [Vendor QR evidence](WP02_VENDOR_QR_VERIFICATION.json) |
