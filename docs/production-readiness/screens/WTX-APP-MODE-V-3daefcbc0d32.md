# WTX-APP-MODE-V-3daefcbc0d32 · Business Space mount

The Consumer host chooses Business Space after real Auth identifies the account, courier routing has been evaluated, and `get_my_account_modes` confirms the requested B&P 2P mode. The standalone entry forwards into Business Space. `Gate` confirms workspace access with the signed-in user's `business_members` rows. It renders loading, profile/session error, workspace access error, existing workspace or first-workspace onboarding. [App dispatch](../../../App.tsx#L181) · [Standalone entry](../../../src/features/BusinessSpace/BusinessSpaceStandaloneEntry.tsx) · [Workspace gate](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L70)

| Navigation family | Registered destinations | Source-backed return behavior |
| --- | --- | --- |
| Main dock | Overview, Features, Orders, Listings, Payouts | Overview clears open work. The other entries open a panel, with Listings sending a Goodies workspace to `goodiesProducts`. |
| Discovery and operations | `feature`, `explore`, `charts`, `actions`, `activity`, `search`, `promotions`, `registration`, `audit` | Registered pages push onto the workspace stack. Stack pop restores the originating profile sheet when appropriate. |
| Inbox | `messages`, `conversation`, `notifications` | The conversation is a nested destination. Notification routing checks the recipient workspace and can switch only to a business in the current membership list. |
| Business account | `help`, `security`, `businessInfo` | Profile-originated pages return to that sheet. Account actions also provide exit to Buyer and sign-out. |
| Goodies operations | `goodiesTools`, `goodiesStore`, `goodiesProducts`, `goodiesBuilder`, `goodiesRequests`, `goodiesOrders`, `goodiesReviews` | The same registered stack with feature access and backend checks. Product and order notification targets preserve the selected entity and owned business. |

The source census records 22 stack keys, five dock controls and 13 sheets. A dock control and a nested page may lead to the same renderer. In particular, Goodies Listings and the Goodies product shortcut open the same workspace-scoped Products page. [Stack dispatch](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L187) · [Dock](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L273) · [Sheets](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx#L236)

### Workspace route entries

All 22 page keys have a source entry, including calls forwarded by Profile and Goodies Tools. Back pops one workspace page. It restores Profile when the first page was opened from that sheet. The links below identify the entry sources. The runtime register records the browser walks completed to date. [Stack and Back](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx) · [Runtime register](../RUNTIME_RECONCILIATION.json)

| Page key | Entry and condition | Source |
| --- | --- | --- |
| `feature` | Workspace Business Tools, Explore, legacy Features, conversation reference, legacy notification and search result. A feature key selects its content. | [Home](../../../src/screens/businessSpace/BusinessSpaceHomeScreen.tsx) · [Inbox and search](../../../src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx) |
| `explore` | Empty setup, Explore more ways to sell and the legacy promotions empty-state action before any feature is active. | [Home](../../../src/screens/businessSpace/BusinessSpaceHomeScreen.tsx) · [Promotions](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `charts` | View charts appears when Sales by Feature has rows. | [Home](../../../src/screens/businessSpace/BusinessSpaceHomeScreen.tsx) |
| `actions` | See all in the action card and the legacy action queue. | [Workspace components](../../../src/screens/businessSpace/BusinessSpaceShared.tsx) |
| `activity` | See all from Recent activity. | [Home](../../../src/screens/businessSpace/BusinessSpaceHomeScreen.tsx) |
| `messages` | Workspace header or a feature message shortcut. | [Workspace components](../../../src/screens/businessSpace/BusinessSpaceShared.tsx) · [Feature](../../../src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx) |
| `conversation` | Messages row or a notification with a conversation reference. The backend authorizes the specific thread. | [Inbox](../../../src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx) |
| `notifications` | Workspace header. Opening a notice uses its business and notification type to select a destination. | [Workspace components](../../../src/screens/businessSpace/BusinessSpaceShared.tsx) · [Notification routing](../../../src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx) |
| `search` | Workspace search handle, while all workspace overlays are closed. The Goodies product and order results have scoped browser and return evidence. | [Workspace host](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx) · [Search results](#workspace-search) |
| `promotions` | Profile, promotion notice or search result. Goodies opens server-managed promotions. Legacy exposes creation when a feature is active. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) · [Promotions](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `registration` | Profile, workspace status banner, setup checklist or verification notice. This page exists after workspace access. The confirmed-empty onboarding route has a separate ID. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) · [Registration](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `audit` | Profile → Activity log. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) |
| `help` | Profile or a contextual support action from registration and promotions. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) · [Support actions](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `security` | Profile → Security and privacy. Password and two-step verification use their registered sheets. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) · [Security](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `businessInfo` | Profile → Business information. The form is scoped to the selected workspace. | [Profile](../../../src/screens/businessSpace/BusinessSpaceSheets.tsx) · [Business information](../../../src/screens/businessSpace/BusinessSpaceAccountScreens.tsx) |
| `goodiesTools` | Features panel → active Goodies. | [Features panel](../../../src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx) |
| `goodiesStore` | Goodies Tools → Store setup or the Goodies checklist shortcut. | [Goodies Tools](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx) · [Checklist](../../../src/screens/businessSpace/BusinessSpaceShared.tsx) |
| `goodiesProducts` | Listings dock in a Goodies workspace, Tools, checklist, add/edit actions and Goodies product notice. Add and focus parameters select states of the same product host. | [Workspace host](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx) · [Goodies Tools](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx) |
| `goodiesBuilder` | The Products row and the Add product type selector both open the owned configuration by ID. | [Goodies builder entries](#goodies-builder) |
| `goodiesRequests` | Goodies Tools → Ingredient requests, builder request link, or an authorized Goodies ingredient notice. | [Goodies Tools and builder](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx) · [Notice mapping](../../../src/features/Goodies/notifications.ts) |
| `goodiesOrders` | Goodies Tools, the Goodies Orders panel shortcut or an owned order notice. | [Goodies Tools](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx) · [Orders panel](../../../src/screens/businessSpace/BusinessSpaceMarketplaceScreens.tsx) · [Notice mapping](../../../src/features/Goodies/notifications.ts) |
| `goodiesReviews` | Goodies Tools → Reviews. | [Goodies Tools](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx) |

The source census also records the four dock panel mounts, so a visible dock control and its panel can be reconciled separately. The existing Listings runtime case opens `WTX-BUSINESS-PANELS-V-a32ad266881b`. The listing wizard mount `WTX-BUSINESS-WIZARD-V-5d3910f4c80d` opens from eligible feature and listing actions. Goodies routes to its dedicated Products page. Stayz uses the shared wizard with its property-specific authorization and save path. [Host](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx) · [Listings](../WP02_BUSINESS_SPACE_LISTINGS_VERIFICATION.json) · [Listing wizard](#listing-wizard)

The scanner checks 46 literal or two-way page calls, five panel calls and 22 sheet calls against their source hosts. Eight page calls receive a value at runtime. Profile and Goodies Tools forward the choices in their own rows. Workspace notices resolve through the Goodies notification mapper or the guarded legacy `d.page` branch. Search uses `goodiesProducts` and `goodiesOrders` in Goodies and an RPC result in legacy workspaces. The action queue forwards `goodiesOrders` or `goodiesProducts` from its typed cases. The remaining notification, search and action results need runtime verification. [Route guard](../../../scripts/inventory-production-readiness.cjs) · [Notice destinations](../../../src/features/Goodies/notifications.ts) · [Business search](../../../src/services/goodiesWorkspace.ts)

### Registered sheets

| Key | Entry and return |
| --- | --- |
| `profile` | Workspace header avatar. Closing restores the workspace. Profile-originated pages restore the sheet on Back. |
| `switch` | Workspace name in the header or Switch business from Profile. Selecting a membership restores its workspace. |
| `addBusiness` | Switch business action for an existing workspace, below the workspace limit. Cancel closes the sheet. |
| `delete` | Business information. Goodies requests a closure review. The legacy sheet checks blockers and exact name confirmation. Closing restores Business information. |
| `language` | Profile Language row. Choosing or closing returns to Profile. |
| `custom` | Workspace date range. Valid dates apply the selected range and close. |
| `stock` | Stock-tracked listing row outside draft status. Save or close returns to the listing context. |
| `refund` | Eligible legacy order row. The amount follows the remaining refundable balance. |
| `promo` | Legacy Promotions Create action when the workspace has enabled features. Close returns to Promotions. |
| `payout` | Workspace payout setup, checklist, or payout methods. Goodies and legacy businesses use their existing setup flows. |
| `request` | Payout panel with the applicable balance, role and status checks. Goodies and legacy requests use their existing renderers. |
| `password` | Security and privacy Change password row. Close returns to Security and privacy. |
| `mfa` | Security and privacy Two-step verification row. Close returns to Security and privacy. |

### Source file roles

| Files | Disposition |
| --- | --- |
| `BusinessSpaceStandaloneEntry.tsx`, `BusinessSpaceScreen.tsx` | Account-mode entry, membership gate and workspace dispatcher. |
| `BusinessSpaceHomeScreen.tsx`, `BusinessSpaceApplication.tsx` | Workspace overview and first-workspace onboarding. The application panel is shared with the existing-workspace registration page. |
| `GeneralCommerceWorkspace.tsx`, `GeneralGroupBuyDraft.tsx` | General order management and payout preferences share one panel. Published-product stock, discounts and group-buy drafts stay inside the selected product editor. |
| `GeneralImportBilling.tsx`, `GeneralVoucherDrafts.tsx` | General import billing and product-level shop vouchers have separate panel IDs. The existing release and publication gates apply. |
| `general-category-picker.tsx`, `generalDraftReadiness.ts`, `generalPhotoDownload.ts`, `generalPhotoOrder.ts` | The category picker belongs to the product editor. Validation, photo download and reordering modules provide controls and helpers within that editor. |
| `BusinessSpaceAccountScreens.tsx`, `BusinessSpaceActivityScreens.tsx`, `BusinessSpaceCommunicationScreens.tsx` | Registered account, activity, inbox and search destinations and their local rendering states. |
| `BusinessSpaceMarketplaceScreens.tsx`, `BusinessSpaceGoodies.tsx`, `BusinessSpaceGoodiesOrders.tsx` | Registered workspace panels and merchant destinations. Their repeated feature, product or order rows provide entry instances. |
| `BusinessSpaceSheets.tsx`, `BusinessSpaceGoodiesSettlement.tsx` | Sheet dispatcher and financial panel or sheet variants. Goodies and legacy renderers retain their respective conditions. |
| `BusinessSpaceShared.tsx`, `BusinessSpaceGoodiesFeedback.tsx` | Shared components and wizard mount support. The wizard presents its own steps. Errors and disabled-control wrappers render inside their calling surfaces. |
| `BusinessSpaceGoodiesLabels.ts`, `goodiesTemplates.ts`, `stayzWorkspaceAccess.ts` | Label adapter, builder template data and Stayz access helper. No independent screen mount. |
| `countries.ts` | Country data module outside the current entry-import trace. Current Business information uses the country options in `BusinessSpaceShared.tsx`. |

### Workspace switch and Profile returns

Chromium signed in as one owner with two workspaces. The switcher showed both memberships and excluded the unrelated business. Each workspace showed its own private listing after selection. Opening Add business and closing the empty disabled form made zero creation calls. [Switch evidence](../WP02_BUSINESS_SHEET_ACTIONS_VERIFICATION.json)

Selecting Français returned to Profile and kept the chosen language through Security and privacy. The Change password sheet showed its mismatch validation and kept Update password disabled. Closing the sheet and then going Back returned to Profile without an Auth write. [Profile evidence](../WP02_BUSINESS_SHEET_ACTIONS_VERIFICATION.json)

The browser displays the Buyer-mode explanation when the current account has Business mode only. The existing Profile remained open. The dual-mode account switched to Buyer, opened Business Space from Buyer Settings and returned to its original workspace with the same session. Sign out then returned to Auth. [Mode switch evidence](../WP02_BUSINESS_MODE_SWITCH_VERIFICATION.json)

### Custom date range

The browser uses date inputs for From and To within the existing sheet. A missing or future date keeps the sheet open with the validation message. Applying a valid pair sends the selected workspace and both dates to the existing dashboard read. Closing restores the previously applied dates when the sheet next opens. [Date range evidence](../WP02_BUSINESS_DATE_RANGE_VERIFICATION.json)

The existing control tests execute the actual dispatcher for every registered key and reject missing and inherited keys. The Goodies API harness checks server-side customer, merchant, staff, and courier scope using real local Auth and PostgreSQL.

At `23c98c9c`, the exported workspace triggered `create_business` before the authenticated membership response. The first gate fix required a membership result before showing setup. The approved onboarding now removes automatic creation from the client. Membership failure presents Retry, and an empty successful response opens the application. [Runtime reconciliation](../RUNTIME_RECONCILIATION.json)

These browser checks verify rendering and client requests. Native back and gestures and additional vendor screens remain open.

### Opening hours

Profile opens Business information for the selected workspace. Chromium edited Monday's time fields, blocked a missing opening time, and restored the stored hours after Back. Save waited for workspace retrieval before returning to Profile. Reopening immediately displayed the new values. The private Goodies schedule matched the stored workspace hours, and an unrelated owner received the tracked permission denial. [Opening-hours evidence](../WP02_BUSINESS_OPENING_HOURS_VERIFICATION.json)

### Business product review notification

The notification carries the business and product UUIDs from the product review migration. Business Space opens the selected product through the existing workspace-scoped Products filter. Older notices with a missing or invalid product UUID open the product list. Chromium verified one visible owned notice, exclusion of notices for a foreign workspace or recipient, the persisted read flag, the exact product and Back through Notifications to the same workspace. A second owner reached a confirmed empty list. [Notification evidence](../WP02_BUSINESS_PRODUCT_NOTICE_VERIFICATION.json) · [Product review notification migration](../../../supabase/migrations/20261106030151_goodies_role_notifications.sql)

### Messages and alert preferences

The two tracked read policies give conversation and message access to participants and members of the conversation's business. Isolated Auth and PostgreSQL confirmed that the merchant and customer could open the same thread, while an unrelated owner saw zero rows. Chromium selected Needs reply, opened the populated thread, and returned through Messages to the same workspace. `WTX-BUSINESS-SPACE-V-582f68cea60f` is the status filter and `WTX-BUSINESS-SPACE-V-95bf0ea56733` is the thread row template. [Inbox evidence](../WP02_BUSINESS_INBOX_VERIFICATION.json)

Profile In-app alerts `WTX-BUSINESS-SPACE-V-3a6732587326` saves with the tracked vendor preference RPC. A new session read the saved value, while the existing orders and Wallet keys persisted. The Goodies Email notifications switch `WTX-BUSINESS-SPACE-V-3a6732587326-2` was disabled. The foreign account could read zero settings rows. [Preference evidence](../WP02_BUSINESS_INBOX_VERIFICATION.json)

## Isolated Auth and PostgreSQL

The earlier GoTrue, PostgREST and PostgreSQL checkpoint confirmed owner and foreign access separation, the legacy vendor creation path and fresh B&P 2P denial. The approved flow supersedes first-workspace creation by a vendor with no workspace access. The latest suite still verifies existing vendor creation of an additional business, with separate counts for businesses, access rows and activity. [Historical evidence](../WP02_BUSINESS_SPACE_BACKEND_VERIFICATION.json) · [Current evidence](../WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json)

Run from the Consumer checkout with the pinned test tools from the existing [local API workflow](../../../.github/workflows/expo-validation.yml). Set `tools_dir` to the isolated npm prefix containing `pg@8.23.1` and `@embedded-postgres/linux-x64@17.6.0-beta.15` after hydrating PostgreSQL's symlinks.

```sh
GOODIES_TEST_PG_MODULE="$tools_dir/node_modules/pg" \
  node scripts/test-goodies-local-api.cjs --business-space-only \
    --native-bin "$tools_dir/node_modules/@embedded-postgres/linux-x64/native/bin" \
    --report /tmp/wantiss-business-space-memberships.json
```

The runner uses a fresh PostgreSQL Unix socket, internal Docker network and loopback API. Add `--storage` to verify real document files and private bucket access. Without that option the backend document records use synthetic paths.

## Integrated browser walk

The owner retry is retained in Chromium at 390×852. A simulated access outage triggered Retry, and after recovery one membership routed to the owned workspace. The prior browser result for a fresh B&P 2P signup, a `P0001` denial and generic Retry, was superseded by approved onboarding. [Historical integrated evidence](../WP02_BUSINESS_SPACE_INTEGRATED_VERIFICATION.json)

Add `--storage --browser-root "$export_dir" --browser-evidence "$evidence_dir"` to the runner command above and make Playwright available to Node. Use an Expo web export with an offline publishable key. The browser routes Auth, REST and Storage to loopback and blocks all other traffic. Supporting dashboard reads use empty test fixtures. Dashboard finance, notification preferences, paid providers and native behavior remain outside the run.

## First-workspace onboarding

`WTX-BUSINESS-ONBOARDING-V-d230f428dd9e` opens after a confirmed B&P 2P account returns zero workspace-access rows. The applicant sees the free account, application form, document requirements and review status. Refresh reads both application status and workspace access. Existing workspaces reuse the same application panel within Business registration. [Application components](../../../src/screens/businessSpace/BusinessSpaceApplication.tsx) · [Approval migration](../../../supabase/migrations/20261209113000_require_approval_for_first_business_workspace.sql)

Chromium signed up a new account, started an application, displayed the staff request for corrections, uploaded three synthetic PDFs to private Storage and resubmitted. An isolated staff session called the same document review and application approval RPCs used by Tiss Admin. After Refresh, the applicant opened the newly approved workspace. PostgreSQL confirmed exactly one workspace, one owner link and no public activation. Separate backend checks denied approval to the applicant, denied staff approval before document verification, preserved privacy and verified that repeated approval did not duplicate the workspace. [Recorded results and screenshot hashes](../WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json)

The paired Admin drawer run reopened Business registration from the approved applicant's Profile. The canonical panel showed the approved application and all three verified documents for the same workspace. Back restored Profile. No new application or workspace was created. The legacy Documents panel reached its existing error state because the isolated fixture lacks the `feature_requirements_status` RPC. [Registration replay](../WP02_BUSINESS_REGISTRATION_VERIFICATION.json)

## Listings and Products entry aliases

| Source entry | Destination |
| --- | --- |
| Listings dock `WTX-BUSINESS-TABS-V-1cc538793056` | In a Goodies workspace, pushes `goodiesProducts`. Otherwise opens the shared panel with `ListingsPanel`. |
| Goodies Tools → Products | Pushes the same `goodiesProducts` renderer, `WTX-BUSINESS-DISPATCH-V-e59e3e678c25`. |
| Add product and focused product links | Reuse that renderer with `add` or `focus` arguments. The add sheet still requires management access. |

The mounted browser check used separate signed-in owners and one private synthetic row per workspace. The generic Listings panel displayed the general listing and Close returned to the workspace. The Goodies dock and Goodies Tools displayed the same product. Back returned to the workspace from the dock and to Goodies Tools from its Products row. Each workspace omitted the other workspace's row. The setup chip displayed `1 of 6` after the membership retry. [Listings evidence](../WP02_BUSINESS_SPACE_LISTINGS_VERIFICATION.json)

These cases passed again with the onboarding change. Product creation, listing publication, commerce and native gestures are outside the route check. [WTX-DEC-0007](../BUSINESS_DECISIONS_LOG.md)

### Goodies reviews

Goodies Tools opens the existing Reviews screen. The read uses `review_target` for both stable ordering and the existing Store or Delivery label. Chromium displayed both reviews for the owned order, kept the unrelated workspace's review hidden and returned to Goodies Tools on Back. PostgreSQL also verified the customer's same two review records and denied the unrelated merchant's read. Previous page and Next page were disabled for the two-row fixture. [Review evidence](../WP02_BUSINESS_GOODIES_REVIEWS_VERIFICATION.json)

### Goodies Store setup

Goodies Tools opens Store setup for the selected workspace. The stored private name and address loaded under the captured member read policy. Chromium changed both fields and went Back. The second visit restored both stored values and PostgreSQL confirmed the store remained private. The unrelated owner received zero rows. [Store setup evidence](../WP02_BUSINESS_GOODIES_STORE_VERIFICATION.json)

### Goodies Ingredient requests

Goodies Tools opens the selected workspace's request list. Chromium displayed the owned request's Needs info state and review note under the tracked list RPC. The unrelated owner was denied. An empty request displayed the name validation, and closing the draft and going Back returned to Goodies Tools with zero submissions. [Ingredient request evidence](../WP02_BUSINESS_GOODIES_INGREDIENT_REQUESTS_VERIFICATION.json)

### Goodies builder

The custom Products row opened the existing owned editor. Add product → Custom product → Pizza opened the offered draft by its ID, and both Back actions returned to Products with zero saves. The unrelated merchant could read zero rows for those builders. The source has a create-by-type fallback, while the Add product selector currently renders only types with an enabled builder. No active caller of the fallback was found. [Builder evidence](../WP02_BUSINESS_GOODIES_BUILDER_VERIFICATION.json) · [Product selector source](../../../src/screens/businessSpace/BusinessSpaceGoodies.tsx)

### Workspace Search

Chromium opened the existing Search handle with its two-tap gesture. The product result opened the exact private product and Back restored the original query. A second query matched a product and an order. Orders kept only the order, opened the exact result and restored the filter on return. Both reads carried the selected workspace ID. The isolated database denied the foreign merchant's order read. Back exited to the workspace, where a new entry opened Search with an empty query. [Search evidence](../WP02_BUSINESS_SEARCH_VERIFICATION.json)

### Listing wizard

The census reads 56 form steps from the 15 feature schemas. The common Review body renders after the last feature step and is shared across those schemas. Goodies has five retained generic step declarations, but its active workspace routes to Products. Stayz uses the same renderer with property-specific requests and owner or admin access. The other 13 feature schemas use the legacy draft path when their workspace feature has been activated. [Source candidates](../MASTER_SCREEN_INVENTORY.json) · [Wizard source](../../../src/screens/businessSpace/BusinessSpaceShared.tsx)

| Feature | Declared steps |
| --- | --- |
| Goodies, legacy declarations | Basics, Photos, Pricing and stock, Variants, Delivery |
| Stayz | Property, Spaces, Photos, Pricing, Rules and calendar |
| Flyz | Route, Schedule, Fare, Photos |
| Woulib | Service, Vehicle, Coverage, Pricing, Availability |
| Rideza | Vehicle, Photos, Rates, Rental terms |
| Habita | Property, Details, Photos, Price and contact |
| Services | Basics, Photos, Pricing, Coverage and availability |
| Arts & Lits | Basics, Details, Photos, Price and shipping |
| Gatherz / Eventiss | Event, When and where, Tickets, Policies |
| Glowz | Treatment, Price and add-ons, Where and when |
| Streamz | Content, Media, Monetisation |
| Dealz | Deal, Offer, Redemption |
| Globiz | Offer, Contact |
| Bidz | Item, Auction, Delivery |
| Lutz | Prize, Tickets and draw, Rules |

Next validates the current step, and Save draft validates the title. Closing a legacy wizard can save a named draft. The shared Review body can reopen each step and delegates submission to the feature-specific path. The legacy `create_draft`, `set_draft_stock` and `publish_listing` definitions were absent from the checked migration and captured SQL. Those side effects remain open under WP-05. [Wizard actions](../../../src/screens/businessSpace/BusinessSpaceShared.tsx) · [Migration reconciliation](../MIGRATION_AND_SCHEMA_RECONCILIATION.md)

Chromium opened the Gatherz Event step from Features, verified that Next stayed on Event with required-field errors, and confirmed that Save draft required an event name. Close restored Features. PostgreSQL kept the same listing count, and the browser issued no create, update or publish call. [Gatherz wizard evidence](../WP02_BUSINESS_GATHERZ_WIZARD_VERIFICATION.json)
