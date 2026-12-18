# Wantiss production readiness

The merchant editor regression fixture now uses the product editor’s scoped save contract and real draft helpers. All seven checks passed, including exact taxonomy, revision and SKU values, inline variant editing, and supplier photo rights gating for both JPEG and WebP. [Regression](tests/merchant-product-editor.test.cjs)

The General purchase and Home guards passed locally with 21 and 293 checks. The protected baselines still compare byte for byte after reversing the reviewed catalogue, search and managed copy changes. Grouped purchase review now uses each selected SKU’s own unit price and quantity. Tests also verify that live catalogue review disables sample payment actions and that live Favs keeps its existing header spacing. [Protected source replay](tests/restore-main-appearance.cjs)

The incremental WP-02 census at Consumer `9491657c` and Admin `62c2a2d` records 631 dispatch declarations, 107 overlay sites, 7,104 interaction candidates and 190 partial runtime records. It groups 193 source candidates into 160 canonical surfaces. The new General Search and Favs routes, merchant panels, Wishlist Address and Admin Shopping Guide have stable source IDs. [Incremental census](docs/production-readiness/WP02_DEC17_INCREMENTAL_CENSUS.md)

Both General shop hosts now share the close callback that restores the current account’s search and refreshes live Favs. The callback regression verified that an account change discards the old search. Fifty focused checks passed. The isolated search screen also passed Chromium at 320, 390 and 430 px. The purchase render fixture now loads the real review helper and passed its variant pricing check. [Evidence](handover/agent-2/evidence/dec18-general-search-close.json)

Wishlist now reads back the exact saved delivery preference before applying it. Mounted Chromium verified the selected radio state, recovery after a failed write, one confirmed owned write, foreign exclusion and Back to Creator Center. The paired Account Studio fields landed in Admin `62c2a2d`. Nine isolated browser and Auth scenarios, 28 focused and CMS checks, six native PostgreSQL checks and both type checks passed. [Evidence](handover/agent-2/evidence/dec18-wishlist-address.json)

Business Tools now keeps confirmed Goodies totals visible when the legacy order source is unavailable. A missing exact listings count disables the legacy read for that workspace. Three mounted Chromium cases and eight isolated membership and approval checks passed. The mixed-workspace Retry recovered the scoped legacy count, with the approved grid and General tile retained. [Evidence](handover/agent-2/evidence/dec18-business-overview-counts.json)

The paired Goodies review and isolation audit now renders the current OrdersPanel theme dependencies while preserving the canonical quantity and name checks. All 47 cross-role checks passed locally. Admin `1fa776d` also restored Home scroll and search parity with the Consumer reference. [Cross-role replay](scripts/audit-goodies-reproductions.cjs) · [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50379646078)

The Goodies secondary-order test fixture now supplies the theme and hairline style used by the mounted component. The four existing checks for duplicate actions, staff access, workspace changes and order filters passed. Goodies CMS source coverage and all 338 Goodies tests also passed locally at Consumer `a70e9fb4`. [Test fixture](tests/goodies-secondary-orders.test.cjs)

The Main dock, inbox tab and thread list now use the account-bound unread contract. Mounted Chromium verified a group badge outside the newest 1,000 preview messages, cleared it after the owner’s saved cursor and excluded the group for an unrelated Buyer. Ten isolated scenarios and 169 focused and protected-source checks passed. [Mounted Main Inbox evidence](handover/agent-2/evidence/dec17-main-inbox-unread.json)

Agent 5 patch 0032 scopes legacy order reads to the account, workspace and current page. Mounted Business Space showed an unavailable source, recovered the exact tenant order after Retry, and supported status filtering. The other workspace saw only its own record. Ten isolated scenarios, 63 focused checks, and 202 Admin parity and regression checks passed. Generic order production and mutation authority remain open. [Mounted merchant orders](handover/agent-2/evidence/dec17-business-legacy-orders.json)

The storefront browser workflow now follows the current Display options and recovery controls. Its existing checks passed at 320, 390 and 430 px for category scrolling, fixed headers, shop chat, arrival options, four recovery states and unavailable ordering. [Rendered evidence](handover/agent-2/evidence/dec17-storefront-category.json)

The Creator Drafts entry change is recorded as an exact reversible edit in the protected Home checks. All 157 Home extraction and Following checks passed. The broader 314-case preview run passed 305. All nine remaining failures reproduced on the pre-Creator revision `c04f78e0` across older group-buy, tile, seller comparison and chat assertions. The browse search fixture now uses the current accessible action and still checks that it opens an empty draft and preserves tile color order.

Agent 5 patches 0030 and 0031 bring 12 managed copy fields to Creator Drafts and Account Studio. The current owner is bound to the draft read, and the Drafts link stays available when Creator Center opens before its availability check finishes. Mounted Chromium verified an unrelated Buyer’s confirmed empty list, cancel with zero writes, one confirmed deletion and return to Creator Center. Ten isolated scenarios, 16 component and CMS checks and six native PostgreSQL checks passed. [Creator Drafts evidence](handover/agent-2/evidence/dec17-creator-drafts.json)

The shared quick menus now use an account-bound unread reader for personal and group messages and keep the existing customer counters for business threads. Isolated Auth and PostgREST verified scoped counts, owner-only cursor updates, denied reads and additive rollback. Two real Realtime sockets received one private refresh each. Both migrations are staged in Consumer main. [Isolated inbox evidence](handover/agent-2/evidence/dec17-inbox-unread-and-realtime.json)

Agent 5 patches 0028 and 0029 now scope the Stayz listing link and property review to the current workspace or staff session. The Admin integration at `cef8f23` also clears selections on staff changes or loss of read access. Nine Consumer, eight focused Admin, 202 Admin parity and regression checks, and one isolated PostgreSQL workspace scenario passed. Mounted verification of the same property across all three apps remains open. [Stayz verification](handover/agent-2/evidence/dec17-stayz-property-readback.json)

Mounted Business Space and Tiss Admin read the same saved Support receipt in one isolated Supabase fixture. One workspace request persisted, the requester and authorized staff saw its exact references, and a foreign owner and staff member without Support access were denied. Ten scenarios passed. Export fulfillment remains open. [Paired intake evidence](handover/agent-2/evidence/dec17-paired-business-export-intake.json)

Admin `4455c66` passed mounted Wallet receipt recovery and read-only denial. Admin `9f476b6` integrates Agent 5 artwork patch 0027 with an Expo web activation fix. The mounted Files picker opened during the original press and rejected a non-image without saving. Fourteen scoped paired assertions, 199 Home parity cases and Admin TypeScript passed. [Mounted Wallet](handover/agent-2/evidence/dec17-admin-wallet-controls.json) · [Mounted Home editor](handover/agent-2/evidence/dec17-admin-home-artwork.json)

Finance Refunds passed the mounted authorized and denied cases through isolated Auth and PostgREST on Admin `93f8637`. Admin `4455c66` confirms Wallet restriction changes against their exact persisted receipts. Eight scoped cases, one native concurrency case, 38 Admin regressions, 199 Home parity cases and TypeScript passed. [Mounted Finance evidence](handover/agent-2/evidence/dec17-admin-money-requests.json) · [Wallet restriction delivery](handover/agent-5/dec17/WALLET-RESTRICTION-RECEIPT.md)

Business Space displays the confirmed Support reference for a data export request. The mounted test persisted one request for the current workspace and verified foreign-account denial. This is the export intake path. Dataset selection, approval and secure delivery remain open. [Verification](handover/agent-2/evidence/dec17-business-export-intake.json)

Business Space Payouts now distinguishes unavailable summary, ledger and history reads from a confirmed empty result. The mounted isolated check returned to the workspace with zero payout submissions, and 33 scoped component and settlement regressions passed. Generic payout authority remains pending. [Browser evidence](handover/agent-2/evidence/dec17-business-payouts.json)

Money requests now bind the displayed amount to the current server quote. A stale quote returned HTTP 409 in isolated PostgREST and required reconfirmation. A Wallet hold blocked the debit, and both cases left the ledger unchanged. The signed callback tests ran offline. The card and refund gates require separate release authorization. [Execution evidence](handover/agent-2/evidence/dec17-money-request-quote.json)

Creator Analytics announces its selected period and recovery states. Member Connections exposes selected tabs and a localized Back action. Work discussions announce failed reads and preserve drafts on retry. Three mounted French dark walks and 175 focused Node checks passed. [Browser evidence](handover/agent-2/evidence/dec17-member-creator-accessibility.json)

Buyer Addresses passed the current isolated browser replay. A denied default change rolled back the first save, and retry reused the draft. Search, pin persistence, canceled and confirmed bulk deletion, tenant boundaries and keyboard return passed in the same 11-case run. [Execution evidence](handover/agent-2/evidence/dec17-buyer-addresses.json)

Wallet Notification details now return to the expanded receipt. Transaction History retains its selected filter, and Wallet Activity buttons announce their pressed state. Wallet copy uses the paired Account Studio fields. Local Auth and PostgreSQL passed 37 scoped Wallet cases and restored the database. Mounted English light and Simplified Chinese dark each passed nine copy and accessibility checks. [Evidence and scope](handover/agent-2/evidence/dec17-wallet-history-notification.json)

The Skin Archive footer no longer covers the notebook editor in the browser. Mounted Chromium verified consent, editor access and Back in light at 390 × 844 and dark at 320 × 740. Native device behavior remains unverified. [Browser evidence](handover/agent-2/evidence/dec17-skin-archive-web.json)

The isolated browser harness now handles a closed tunnel during Chromium shutdown. External connections remain denied. The loopback regression covers the reset and a subsequent HTTP 403. The regression runs before the hosted local API suite. [Test](tests/qa/browser-tunnel.test.cjs) · [Prior runner failure](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50009851417)

The Skin Archive beauty notebook now compiles after the managed-copy update. The repair restores the existing section action. Consumer TypeScript, configured lint and an Expo web export passed locally. [Baseline failure and reviewed candidate](handover/agent-3/patches/0005-skin-archive-jsx-call.patch)

The current Consumer CI baseline passed Expo, isolated API, Home, purchase and the Services, Rideza and Habita runs. The Wallet quick menu restores Wallet Home and the All filter after entering Points from Rewards. The paired Admin and Business Space browser run passed 29 isolated cases, including owned, foreign and empty memberships and exact first-workspace approval. [Hosted Expo](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50007290983) · [Wallet evidence](handover/agent-2/evidence/dec17-wallet-activity-origins.json) · [Paired approval](handover/agent-2/evidence/dec17-paired-approval.json)

The December 17 QA integration adds reproducible per-screen reporting, nine synthetic fulfilment examples, local CMS shutdown coverage and offline Stripe signatures. Goodies source coverage and all 338 Goodies tests passed locally. The paired Admin catalogue and Konsoliss preview passed hosted Admin validation. [Verification](handover/agent-2/evidence/dec17-qa-integration.log)

Engineering coordination for Consumer and Tiss Admin is tracked in the [repository handover](handover/README.md). It records specialist deliveries, reservations, reproducible evidence and integration status.

The Size Archive tutorial again advances through its numeric steps. Agent 3’s one-condition repair passed Consumer TypeScript, configured lint and Expo web export. [Verification](handover/agent-2/evidence/dec17-size-archive.log)

The Goodies financial concurrency fixture now loads the approved 0.77% FX migrations for its FX cases. The isolated PostgreSQL run passed settlement, refunds, stale quotes, permission denial and idempotent reference publication. [Test results](handover/agent-2/evidence/dec17-financial-concurrency.log)

Cash In announces expansion, selected categories and filter selections on web. Forty mounted-browser checkpoints covered Cash In, SpotlightGuide and Utility in light and dark. Utility figures and biller actions used local preview data. [Browser evidence](handover/agent-2/evidence/dec17-cash-in-utility-web.log)

The December 17 census maps the refreshed Wallet, Utility, Social Profile and Creator source. It records 615 dispatch declarations, 100 JSX overlay sites, 6,544 interaction candidates and 179 scoped runtime records. The reconciliation groups 174 sources into 142 canonical surfaces. [Incremental census](docs/production-readiness/WP02_DEC17_INCREMENTAL_CENSUS.md)

Personal Information passed isolated authenticated read recovery, input validation, partial save and metadata retry, foreign-scope readback and keyboard return. Native verification remains open. [Verification](docs/production-readiness/WP02_BUYER_PERSONAL_INFORMATION_VERIFICATION.json)

Profile Privacy and Moments have scoped Chromium verification. Native playback, remaining visual references and the full interaction census stay open. [Browser verification](handover/agent-2/evidence/dec17-privacy-moments-web.log)

The current Wallet Activity cursor passed isolated forward and rollback verification. The old offset reader remains available during a staggered rollout. Hosted application, installed devices and the separate current detail/notification return checks remain open. [Evidence](handover/agent-2/evidence/dec17-wallet-activity-paging.json)

Money request card settlement verifies the exact captured amount and currency against the original payment before binding the provider intent. Sixteen synthetic webhook cases and ten offline Stripe checks passed. [Executed tests](handover/agent-2/evidence/dec17-money-request-capture.log)

Account Studio and Creator draft preflight passed 32 paired isolated checks. The scoped CMS changes do not activate any provider, release or commercial rule. [Verification](handover/agent-2/evidence/dec17-account-creator-cms.log)

The full scoped isolated API and browser suite passed 81 cases and database restore. The Wallet receiving credential remained stable across Account navigation and foreign access was denied. [Executed cases](handover/agent-2/evidence/dec17-full-isolated-api.json)

The production-readiness program covers the consumer app, Business Space, Tiss Admin, and their shared Supabase backend. Source, isolated evidence, and release authorization are tracked per work item.

## Integration checkpoint · 2026-12-14

On the newer five-language source baseline, nine isolated Auth and Chromium scenarios passed in the Business information picker walk. It verified calling-code search, empty results, Escape and Close, draft isolation and the return to Profile. The specialist files await transfer from the shared Page, and the hosted Home, Goodies and paired Admin validation failures remain open. [Picker evidence](docs/production-readiness/WP02_BUSINESS_INFORMATION_PICKER_VERIFICATION.json) · [Intake](docs/production-readiness/AGENT_WORK_REGISTER.md) · [CI](docs/production-readiness/DEPENDENCIES_AND_BLOCKERS.md)

The separate Business Space password walk verified one Auth update, sheet return and sign-in with the new credential to the same workspace. The original password was rejected in a fresh browser context. [Password evidence](docs/production-readiness/WP02_BUSINESS_PASSWORD_VERIFICATION.json)

The dedicated Buyer Settings Log Out walk passed nine isolated web cases, including cancellation, successful Auth logout, refresh-token revocation and the next account’s independent Settings locale. All ten appearance regression tests passed. [Log Out evidence](docs/production-readiness/WP02_BUYER_LOGOUT_VERIFICATION.json)

Settings Detail now uses the Main theme. The isolated browser walk verified Language in both appearances, Notifications in dark, the French radio selection and Back to Settings. No language preference update occurred. [Appearance evidence](docs/production-readiness/WP02_SETTINGS_DETAIL_APPEARANCE_VERIFICATION.json)

The Buyer Login Devices action now confirms revocation before sending one Auth request scoped to other sessions. The isolated browser verified cancellation, successful revocation, a retained current session and return to Settings. [Login Devices evidence](docs/production-readiness/WP02_BUYER_LOGIN_DEVICES_VERIFICATION.json)

The Buyer Account ID, Account Verification and Linked Accounts sheets show the current identity. Two isolated accounts verified the readback, the guard against disconnecting the only provider and the return to Settings without any identity mutation. [Identity evidence](docs/production-readiness/WP02_BUYER_ACCOUNT_IDENTITY_VERIFICATION.json)

The Buyer phone country picker passed isolated calling-code search, empty results, cancellation, draft reset and return to Settings. The test sent no SMS and left the synthetic contact details unchanged. [Picker evidence](docs/production-readiness/WP02_BUYER_PHONE_COUNTRY_VERIFICATION.json)

The Buyer Notifications read-failure check reproduced default controls after HTTP 503 on the earlier build. The current isolated browser kept those controls unavailable through repeated failure and recovered the four saved preferences after Retry without an update. [Retry evidence](docs/production-readiness/WP02_BUYER_NOTIFICATION_RETRY_VERIFICATION.json)

The save verification covered an HTTP 503, a competing update, one successful retry and creation of a missing preference row. The existing switch state, unrelated preferences and legacy profile currency were preserved in their corresponding cases. [Save evidence](docs/production-readiness/WP02_BUYER_NOTIFICATION_SAVE_VERIFICATION.json)

The Account & Security page and Login Devices sheet now use the manual Main palette. Isolated Chromium covered both palettes, keyboard Close and Back, and comparison of the restored light view. A separate real Auth case confirmed the current session remains valid after other-session revocation. [Appearance evidence](docs/production-readiness/WP02_BUYER_LOGIN_DEVICES_APPEARANCE_VERIFICATION.json)

Buyer Help Center passed the no-write validation walk, keyboard return and retry after a rejected submission. Isolated PostgreSQL confirmed one open request for the caller and excluded it from a separate Buyer account. Admin processing remains a separate check. [Help Center evidence](docs/production-readiness/WP02_BUYER_HELP_CENTER_VERIFICATION.json)

The Region preference check covered a real rejected write, scoped retry, first save and keyboard return. The existing currency success path retained a region changed from another session. The initial Region checkpoint recorded the separate currency failure. [Region evidence](docs/production-readiness/WP02_BUYER_REGION_PREFERENCE_VERIFICATION.json)

The new currency routine updates both account records together. Local verification covered both permission denial paths, rollback, account isolation, concurrent updates, migration removal and reinstallation, and About keyboard return. The hosted rollout and installed checks retain their separate gates. [Currency and About evidence](docs/production-readiness/WP02_BUYER_CURRENCY_ATOMIC_VERIFICATION.json)

Buyer Addresses passed validation without a write, keyboard return, owner-scoped rows and a first save whose default selection was denied and retried. The delete flow kept both rows on cancellation and promoted the next default after confirmation. [Address evidence](docs/production-readiness/WP02_BUYER_ADDRESSES_VERIFICATION.json)

## Integration checkpoint · 2026-12-12

WP-02 now maps 71 scoped Buyer and Business Space surfaces, including Following, Wishlist privacy and gifting, profile and membership, vouchers and appearance. The 85 source candidates map to stable IDs. Following has scoped hosted Chromium evidence at `efe3c433`. Local Chromium also verified the two membership entries, Wishlist privacy transitions and checkout and direct-purchase voucher transitions. The product page opens on Expo web with its original image proportions. The updated compact inbox passed the hosted 81-case isolated API run. Business Space Profile restored its independent appearance after explicit sign-in and kept Main light. Native and live-data acceptance remain open. Consumer `685e0087` serializes feature appearance writes and verifies the two intervening founder-approved Wishlist corrections against the original purchase lock. The [screen inventory](docs/production-readiness/MASTER_SCREEN_INVENTORY.md) and [current handover](docs/production-readiness/NEXT_AGENT_HANDOVER.md) track test scope and dependencies.

The signed-in Wallet-only preview now has real isolated Auth, balance and exchange-rate evidence, including a balance change during confirmation. Business Space verified the scoped Goodies promotion list and closing the legacy composer without submitting. Legacy promotion submission requires its canonical backend contract. [Wallet evidence](docs/production-readiness/WP02_WALLET_GROUP_VERIFICATION.json) · [Promotions evidence](docs/production-readiness/WP02_BUSINESS_PROMOTIONS_VERIFICATION.json)

Business Space Security now clears unverified TOTP factors on Close and preserves accepted enrollment. Web confirmation now preserves a cancelled security action and applies accepted MFA or other-session changes. The data-export action creates a private support request for the current workspace. Full export fulfilment remains an Admin workflow. [Security evidence](docs/production-readiness/WP02_BUSINESS_SECURITY_VERIFICATION.json) A live workspace rotated its Vendor QR, and restricted and unpublished states skipped issuance in the browser. [Vendor QR evidence](docs/production-readiness/WP02_VENDOR_QR_VERIFICATION.json)

## Integration checkpoint · 2026-12-10

WP-02 verified Tiss Admin People → Permissions with isolated Auth and PostgreSQL. The selected row opens the exact staff UUID and returns to the filtered directory. The Customers drawer passed the exact customer lookup and the separate restriction-access check. [Customers evidence](docs/production-readiness/WP02_ADMIN_CUSTOMERS_VERIFICATION.json) Wallet QR Back restores Wallet Settings and then Wallet and Me. [Wallet QR evidence](docs/production-readiness/WP02_WALLET_RECEIVING_QR_VERIFICATION.json) The agent work register tracks delivery, integration, testing and the acceptance gates separately. [Permissions evidence](docs/production-readiness/WP02_ADMIN_PERMISSIONS_VERIFICATION.json) · [Agent work register](docs/production-readiness/AGENT_WORK_REGISTER.md) · [Next agent handover](docs/production-readiness/NEXT_AGENT_HANDOVER.md)

## Addendum 01 · Feature Color Palette

The palette contract uses the existing CMS publication lifecycle for 22 existing consumer and Business Space origins. Tiss Admin Content Studio exposes the Feature Color Palette editor. An authorized editor can save a private draft and a staff member with publishing rights can publish their saved draft. Restoration creates a new publication. Consumer and Business Space use the last validated version on a failed refresh.

The consumer implementation starts from main commit `2cc8f24bc5aa680a0a951d1b2950ab97eb5209a7`. The matching Admin work starts from `ad372647456a3b9edd2eb9fa567b9e51c8fc8b8e`. The paired migration is `20261209060000_wantiss_feature_palettes.sql`.

| Register | Scope |
| --- | --- |
| [Design system](docs/production-readiness/DESIGN_SYSTEM_LOCK.md) | Existing tokens, overrides, mixed-origin and motion rules |
| [Shared components](docs/production-readiness/SHARED_COMPONENT_INVENTORY.md) | Source, render surfaces, and feature applicability |
| [CMS coverage](docs/production-readiness/CMS_SURFACE_REGISTRY.md) | Permissions, lifecycle, versioning, and consumer reads |
| [Placeholder removal](docs/production-readiness/MASTER_PLACEHOLDER_REGISTER.md) | Isolated data, test harnesses, and removal |
| [Addendum verification](docs/production-readiness/FEATURE_PALETTE_VERIFICATION.md) | Tests, evidence, and acceptance gates |

Production acceptance requires the authorized shared migration and installed-device verification of the consumer, Business Space, and Admin workflows.

## Programme checkpoint · 2026-12-09

[Master work package register](docs/production-readiness/WORK_PACKAGE_REGISTER.md)

- **WP-00 preflight recorded.** Both current main baselines, read-only Supabase ledger, local capabilities, and six exact-revision CI failures are recorded in the [dependency register](docs/production-readiness/DEPENDENCIES_AND_BLOCKERS.md).
- **WP-01 requirements trace started.** The initial [rules register](docs/production-readiness/BUSINESS_RULES_REGISTER.md) and [decision log](docs/production-readiness/BUSINESS_DECISIONS_LOG.md) preserve approved boundaries and list the source evidence still needed.
- **WP-02 census underway.** The [screen inventory](docs/production-readiness/MASTER_SCREEN_INVENTORY.md), [interaction inventory](docs/production-readiness/INTERACTION_INVENTORY.md), and [initial deferred surfaces](docs/production-readiness/MISSING_AND_DEFERRED_SURFACES.md) track the static scan and source gaps. The [runtime register](docs/production-readiness/RUNTIME_RECONCILIATION.json) links rendered Consumer Auth and cart search cases to their source IDs. The [Tiss Admin host trace](https://github.com/momojdy/tiss-admin/blob/74bd81e/docs/screen-host-census.md) covers 16 source destinations.

The Business Space gate now waits for a verified membership response before starting first-workspace setup. It preserves the existing retry and setup interfaces. Five Chromium cases verified membership failure, retry, the Features panel and return, and the confirmed-empty setup path with isolated responses. The seven Admin Auth views also have a paired source trace. [Business Space evidence](docs/production-readiness/WP02_BUSINESS_SPACE_VERIFICATION.json)

First-workspace onboarding implements [WTX-DEC-0007](docs/production-readiness/BUSINESS_DECISIONS_LOG.md). Free B&P 2P signup opens the application when there is no workspace access. Chromium and isolated Supabase verified private document upload, corrections, resubmission and one workspace after staff approval. Owner retry, foreign access isolation and both Listings paths also passed. The Admin Chromium run verified Super Admin, restricted and suspended staff routing. Installed-device checks and the wider route and role census remain open. [Onboarding evidence](docs/production-readiness/WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json) · [Next agent handover](docs/production-readiness/NEXT_AGENT_HANDOVER.md)

The Admin Ecosystem run verified Grid, Table and global search into the same Stays hub, the Bookings return path, and the dedicated Potssy, Goodies and Konsoliss routes. An Ecosystem-only staff grant could read the directory snapshot and recovered from denied Finance access. [Ecosystem evidence](docs/production-readiness/WP02_ADMIN_ECOSYSTEM_VERIFICATION.json)

The subsequent Operations walk verified the linked application from a renamed workspace through the staff drawer, with another business sharing the workspace's display name. Opening Business Records again showed the list, and missing documents kept approval blocked. [Operations evidence](docs/production-readiness/WP02_ADMIN_OPERATIONS_VERIFICATION.json)

The Finance and Analytics walk covers authorized service navigation, unmapped service labels, Finance-only staff and the shared transaction and refund drawer. The legacy refund request and financial action queue still need reconciliation in WP-14. [Evidence](docs/production-readiness/WP02_ADMIN_FINANCE_NAVIGATION_VERIFICATION.json)

The paired approval walk uses one isolated Supabase backend. The applicant uploaded three documents in Business Space, a reviewer fetched private document bytes and approved through the Admin drawer, and both apps opened the same workspace ID. [Evidence](docs/production-readiness/WP02_PAIRED_APPROVAL_VERIFICATION.json) · [Programme integration](docs/production-readiness/PROGRAMME_INTEGRATION.md)

Tiss Admin Content Studio preserves the selected page and returns to the section that opened it. Isolated Auth and CMS reads verified Content viewer and editor access with a private Settings draft. [Content Studio evidence](docs/production-readiness/WP02_ADMIN_CONTENT_VERIFICATION.json)

Tiss Admin People opens staff records by account ID and displays persisted restriction history. Isolated Auth and PostgreSQL verified the two staff grants and the viewer's selected account. [People evidence](docs/production-readiness/WP02_ADMIN_PEOPLE_VERIFICATION.json)

The People Businesses list follows canonical IDs into the workspace or Operations queue. The isolated browser walk covered duplicate business names, linked and unlinked applications, and the linked profile’s return to People. [Business route evidence](docs/production-readiness/WP02_ADMIN_PEOPLE_BUSINESS_VERIFICATION.json)

The audit and access walk verified persisted audit reads and both signed-in access request entry points. The fallback directs staff to a Super Admin while the durable request workflow remains open. [Audit and access evidence](docs/production-readiness/WP02_ADMIN_AUDIT_ACCESS_VERIFICATION.json)

Admin Branding loads its saved settings before allowing publication. The isolated run checked the name and audit read-back, both saved image paths, and the view and edit Settings grants. [Branding evidence](docs/production-readiness/WP02_ADMIN_BRANDING_VERIFICATION.json)

The dedicated Goodies and Konsoliss editor links preserve their selections on return to Content Studio. The Content gate remained effective when Ecosystem-only staff followed the Goodies link. [Dedicated editor evidence](docs/production-readiness/WP02_ADMIN_DEDICATED_EDITORS_VERIFICATION.json)

The marketplace preview uses separate general and cart search entries. Chromium verified their result and return states and reproduced and verified the fix for the blank picture picker. [Marketplace search evidence](docs/production-readiness/WP02_MARKETPLACE_SEARCH_VERIFICATION.json)

Stayz now shows an error for an invalid price and keeps the Filters modal open. The isolated route walk covered hotel results, a property return and all five nested tabs. The local Android Admin recovery smoke passed with Maestro and ADB. [Stayz evidence](docs/production-readiness/WP02_STAYZ_ROUTES_VERIFICATION.json) · [Android evidence](docs/production-readiness/WP02_ADMIN_ANDROID_SMOKE.json)

Photos, Reviews and My stays booking details have separate route evidence. The fixture used a synthetic upcoming booking and review. [Stayz detail evidence](docs/production-readiness/WP02_STAYZ_DETAIL_VERIFICATION.json)

The full Buyer export verified the Stayz carousel shortcut and return to Home using the existing server entry registry. The isolated suite passed 39 checks and reconciled the restored checkout session. All 49 literal-import exceptions have source dispositions. [Buyer Home evidence](docs/production-readiness/WP02_BUYER_HOME_VERIFICATION.json) · [Source dispositions](docs/production-readiness/WP02_STATIC_ENTRY_RECONCILIATION.md)

The compatibility walk verified all 14 Buyer Home entries and returns and five unavailable shortcut notices. It corrected missing Back labels in three feature Homes and a demo banner that intercepted Back in Frenzies. Chromium recorded ten synthetic screenshots, and all 52 isolated scenarios passed. [Compatibility evidence](docs/production-readiness/WP02_BUYER_COMPATIBILITY_VERIFICATION.json)

The Android Admin development bundle passed staff sign-in, Stays hub entry, Finance denial and return to Ecosystem through Maestro and isolated Auth. Installed approval and onboarding remain separate checks. [Android role evidence](docs/production-readiness/WP02_ADMIN_ANDROID_ROLE_VERIFICATION.json)

Goodies order history now returns to Wantiss Home when opened from the restricted Buyer shortcut. The isolated run verified the owner’s completed order, foreign read denial and the corrected Back action. All 53 checks passed. [Goodies history evidence](docs/production-readiness/WP02_GOODIES_HISTORY_VERIFICATION.json)

The next isolated run passed 54 checks, including the Konsoliss Sourcing+ support sheet and return. The sheet explains that contacting the team places no order and charges nothing. [Sourcing evidence](docs/production-readiness/WP02_BUYER_COMPATIBILITY_VERIFICATION.json)

The Buyer discovery fixture verified that For You and search revalidate through their own route calls, open the original product in the isolated catalogue and return through Goodies Home. All 56 checks passed. [Discovery route evidence](docs/production-readiness/WP02_GOODIES_DISCOVERY_ROUTE_VERIFICATION.json)

The follow-up verified the original store from a merchant card and kept product details closed when route revalidation denied access. All 58 isolated checks passed. [Discovery follow-up](docs/production-readiness/WP02_GOODIES_DISCOVERY_ROUTE_VERIFICATION.json)

An owned Goodies order notification in My Activity opens Order History directly and returns to the same Notifications tab. Chromium confirmed the persisted read status and foreign notification denial against isolated PostgreSQL. [Notification route evidence](docs/production-readiness/WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)

The three Goodies shortcuts from Buyer Saved now return to the collection. The buyer can then return to Goodies Home and Wantiss Home. [Saved route evidence](docs/production-readiness/WP02_BUYER_SAVED_ROUTE_VERIFICATION.json)

Standalone Notifications and Messages now expose accessible Back buttons. The isolated conversation run verified the participant's message, foreign denial and the return through Messages to its originating Notifications tab. [Conversation route evidence](docs/production-readiness/WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)

Buyer Saved now opens the existing Stayz Saved tab and Gatherz Favorites view directly. Both returned to the Buyer collection in Chromium. The combined suite passed all 60 isolated checks. [Collection evidence](docs/production-readiness/WP02_BUYER_FEATURE_COLLECTIONS_VERIFICATION.json)

The standard Android 35 emulator captured readable Tiss Admin sign-in, password recovery and return screens. ADB verified both taps against Android's accessibility tree. The separate ATD emulator carries the signed-in Maestro evidence. [Android visual evidence](docs/production-readiness/WP02_ANDROID_VISUAL_VERIFICATION.json)

Wallet activity shows a retry when the ledger request fails, and Back restores Wallet Home and Me. All 62 isolated checks passed, including owner and foreign visibility over a read-only fixture projection, Money and Points filters, and recovery after a denied read. [Wallet evidence](docs/production-readiness/WP02_BUYER_WALLET_ACTIVITY_VERIFICATION.json)

Wantiss ID now has named entry and Back controls. The 63-check isolated run verified authenticated QR issuance, the rendered code, return to Me and the limited public projection. [Wantiss ID evidence](docs/production-readiness/WP02_BUYER_ID_VERIFICATION.json)

Woulib's Find and Offer controls returned to the existing feature Home. Chromium verified destination selection and the disabled publish action for identical pickup and destination. The combined isolated run passed 64 checks. [Woulib evidence](docs/production-readiness/WP02_WOULIB_ROUTE_VERIFICATION.json)

All ten Help and Feedback entries across Services, Habita, Rideza, Bidz and Arts & Lits opened the shared form with the expected feature-specific subject. The combined suite passed 69 isolated checks. The source scanner also reconciled all 40 Gatherz route keys. [Support evidence](docs/production-readiness/WP02_BUYER_SUPPORT_ROUTE_VERIFICATION.json) · [Source reconciliation](docs/production-readiness/WP02_STATIC_ENTRY_RECONCILIATION.md)

Gatherz keeps the Past tickets tab selected when the buyer returns from a ticket detail. The isolated suite passed 71 checks, including both ticket detail entry paths, the QR overlay and independent demo account state. [Ticket evidence](docs/production-readiness/WP02_GATHERZ_TICKET_ROUTE_VERIFICATION.json)

Buyer Saved keeps its feature cards in the same order when the Stayz count arrives. Chromium reproduced the previous reordering and verified the correction in the 72-check isolated run. [Saved evidence](docs/production-readiness/WP02_BUYER_SAVED_ROUTE_VERIFICATION.json)

Prezo's Waitlist and Orders opened distinct empty views. Profile led through Help to the policy page, which showed the unpublished notice and returned through both screens. The isolated suite passed 73 checks. [Prezo evidence](docs/production-readiness/WP02_PREZO_ROUTE_VERIFICATION.json)

The Glowz route walk exercised Explore, Bookings, Favorites and Profile with the existing prototype records. The combined suite passed 74 isolated checks, including the booking and notification return paths. [Glowz evidence](docs/production-readiness/WP02_GLOWZ_ROUTE_VERIFICATION.json)

The Admin Ingredient requests walk completed runtime tracing for all 16 shell page keys. The isolated suite passed 29 checks, including the notification route, its persisted read state, the staff grant boundary and both return paths. [Ingredient requests](docs/production-readiness/WP02_ADMIN_INGREDIENT_ROUTE_VERIFICATION.json)

The Goodies Courier walk verified the assigned delivery through acceptance, pickup and completion and an empty list for an unrelated courier. The combined run passed 80 isolated scenarios, and 18 focused courier tests passed. [Courier evidence](docs/production-readiness/WP02_COURIER_ASSIGNMENT_VERIFICATION.json)

The Admin census now records the disposition of all 14 detail drawer keys. The 31-check isolated run confirmed where disconnected People and Finance lists leave no drawer to open and verified the return to the live transaction list. [Drawer reconciliation](docs/production-readiness/WP02_ADMIN_DRAWER_RECONCILIATION.json)

The Admin product-submission notification links directly to the pending Goodies record. The 34-check isolated run verified read-only access, blocked approval and public-catalogue isolation. [Product notices](docs/production-readiness/WP02_ADMIN_PRODUCT_NOTICE_VERIFICATION.json)

The 35-check Admin run verified Goodies Hub aliases into Product review, Content editor and Fees, with the existing staff permission checks and Ecosystem returns. [Goodies Hub](docs/production-readiness/WP02_ADMIN_GOODIES_HUB_VERIFICATION.json)

The paired Business Space run passed 12 checks. The product-review notification opened the exact workspace product, marked the notice read and returned to Notifications. Foreign-workspace and foreign-recipient notices stayed hidden. [Business product notice](docs/production-readiness/WP02_BUSINESS_PRODUCT_NOTICE_VERIFICATION.json)

The Business Space census records all 13 sheet keys. The inbox run passed 15 isolated checks, including scoped conversation reads, return to Messages and persistent in-app alerts. [Inbox evidence](docs/production-readiness/WP02_BUSINESS_INBOX_VERIFICATION.json) · [Registered sheets](docs/production-readiness/screens/WTX-APP-MODE-V-3daefcbc0d32.md#registered-sheets)

The next Business Space run passed 17 checks. The workspace switch restored the correct private listing, and Profile recovered from Language and Security with the chosen language. [Sheet actions](docs/production-readiness/WP02_BUSINESS_SHEET_ACTIONS_VERIFICATION.json)

The paired Business Space and Admin replay passed 18 checks. Custom range verified the exact dashboard request and restored applied dates after cancel. Staff approval still opened the same private workspace in both apps. [Date range and paired replay](docs/production-readiness/WP02_BUSINESS_DATE_RANGE_VERIFICATION.json)

The next paired run passed 19 checks. It verified Business information validation, draft cancellation, immediate read-back and private schedule sync. The source census now maps the four Business Space panels and the listing wizard mount. [Opening hours](docs/production-readiness/WP02_BUSINESS_OPENING_HOURS_VERIFICATION.json) · [Workspace routes](docs/production-readiness/screens/WTX-APP-MODE-V-3daefcbc0d32.md#workspace-route-entries)

The registration replay verified that the approved workspace owner can open the same application and three verified documents from Profile. The isolated legacy Documents read remains a schema dependency. [Registration evidence](docs/production-readiness/WP02_BUSINESS_REGISTRATION_VERIFICATION.json)

Goodies Tools Reviews uses the tracked review column. The isolated browser walk verified the owned store and delivery reviews, foreign exclusion, disabled pagination and return to Goodies Tools. [Review evidence](docs/production-readiness/WP02_BUSINESS_GOODIES_REVIEWS_VERIFICATION.json)

Business Space Search restores the query and filter after product and order navigation. The isolated test checked the selected workspace on both reads, the foreign order policy and a fresh search after exit. [Search evidence](docs/production-readiness/WP02_BUSINESS_SEARCH_VERIFICATION.json)

The 22-check paired run added the Goodies Store setup route. It verified owned private data, foreign exclusion, draft cancellation and return to Goodies Tools. [Store setup evidence](docs/production-readiness/WP02_BUSINESS_GOODIES_STORE_VERIFICATION.json)

The next paired run passed 23 checks, including the Goodies vendor ingredient request read, foreign denial and cancellation of an invalid draft. [Ingredient evidence](docs/production-readiness/WP02_BUSINESS_GOODIES_INGREDIENT_REQUESTS_VERIFICATION.json)

The Business Space listing census now records 56 feature step declarations and one shared Review body. Legacy draft and publication RPCs are tracked under WP-05. [Listing wizard](docs/production-readiness/screens/WTX-APP-MODE-V-3daefcbc0d32.md#listing-wizard)

The targeted Goodies builder scenario verified both owned entries, the foreign exclusion and both Back actions. [Builder evidence](docs/production-readiness/WP02_BUSINESS_GOODIES_BUILDER_VERIFICATION.json)

The Gatherz listing runtime check verified the Event step, the Next and Save draft guards and the return to Features. [Gatherz wizard evidence](docs/production-readiness/WP02_BUSINESS_GATHERZ_WIZARD_VERIFICATION.json)

The paired browser run verified the Business-only account's Buyer-mode explanation, the dual-mode account's return from Buyer Settings and sign-out. [Mode switch evidence](docs/production-readiness/WP02_BUSINESS_MODE_SWITCH_VERIFICATION.json)
