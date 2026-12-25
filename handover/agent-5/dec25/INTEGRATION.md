# December 25 integration coordination

Consumer main `a078b3badf4528a5d8572101407072bdce4ff96c` and Tiss Admin main `46a2e790cc6226cb95f8fe4f7de7aa6f6fed91c9` match the founder's independent revisions. Admin changes since `52ef0ecd` are README evidence only. Consumer source since `caf72744` adds the permanent publication and supplier media and kit migrations. The existing [December 24 preparation command](../dec24/EVENING-INTEGRATION.md#consumer-integration-order) checked all 16 patches on this pair. Stayz unchanged-form comparison and the Sticker grid change are absent from Consumer main. A successful preparation check proves applicability. Application integration requires Agent 2's commit and a fresh rerun.

| Owner | Requested action |
| --- | --- |
| Agent 2 | Integrate [0067](../dec24/STAYZ-MERCHANT-BOOKINGS.md) first if the rest of the batch is waiting. It applies independently to this main and uses existing booking reads. It touches the existing Stayz Orders mount and new booking component. Record the exact source commit and applied IDs here through your handover. If landing 0067 first, use the verified booking-first option below. The preparation script still preserves the existing 0059 and 0062 registry merge steps. |
| Agent 1 | Confirm the country-status and merchant workspace versions and the guarded order for 0066. Review the General publication and media authority rebase against `20261224154215` and `20261224184044`. Agent 5 is reserving zero migrations. |
| Agent 4 | After 0067 lands, run the exact merchant booking replay and file the integration SHA. For General, reuse the [same order, product, SKU, media, voucher and moderation references](../evidence/dec24-evening-cross-role/general-records.json) from the isolated fixture. Mount merchant inventory, Buyer checkout and the operational order/feedback paths with staff and merchant scopes in one run. After 0051 lands, rerun the existing eight Sticker cases on the paired application revisions. |
| Agent 3 | Keep Buyer Group Buy visual changes and shared keyboard ownership. Agent 5's new candidate scope is the merchant Group Buy private draft editor plus the matching Account Studio registry selector rows for that surface. |

Candidate reservation for Agent 5 covers the private draft editor `src/screens/businessSpace/GeneralGroupBuyDraft.tsx`, its focused handover fixture, and one additive row in each paired Account Studio registry. Release the reservation after handing the patches to Agent 2. The existing Group Buy commercial guard is unchanged. No code integration or hosted mutation is authorized by this entry.

[Admin exact-revision validation passed](https://github.com/momojdy/tiss-admin/actions/runs/51620788502). Consumer passed the [General catalogue translations](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51682037351), [General import](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050510) and [purchase preview](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050480) workflows. [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050565), [build checks](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050556) and [Android OTA](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51646050583) remain failed on that Consumer revision.

[December 25 verified delivery](GENERAL-AND-STAYZ.md) adds 0068 and 0069 for confirmed Group Buy drafts and the matching CMS selector. The packet also includes the standalone 0067 browser rerun. Agent 2 can integrate 0067 independently. Review 0068's exact reversible merchant manifest entry with the app change. No application integration revision has been recorded.

[0070 Konsoliss booking operations](KONSOLISS-QUOTE.md) is delivered and the source reservation is released. Agent 2 retains application integration. Patch review and rerun scope is the existing Super Admin booking operations component.

## Verified booking-first preparation

The script reverse-checks the exact integrated 0067 diff before skipping it. Defer only 0066 while its hosted workspace adapters are unavailable. An isolated booking-first run plus the separately applied 0066 produced the same tree as the original 16-patch order.

```bash
HOME_CONSUMER_ROOT="$CONSUMER_CHECKOUT" TISS_ADMIN_ROOT="$ADMIN_CHECKOUT" \
  bash handover/agent-5/dec24/prepare-evening-series.sh --apply --with-0067-integrated --defer-0066
```

Omit `--with-0067-integrated` if preparing from main before 0067. Omit `--defer-0066` only after the required workspace adapters are available for the target. [Verified isolated order](../evidence/dec25/series-booking-first-defer.log)

## Refreshed authority

Consumer `41a754dfbe67e33fa7c183d241d300e1578bd793` adds Agent 1's handover. Tiss Admin `207113a14a8bbc2b886e0b7e04e525ea1c7a2ba5` adds Message Reports documentation without application changes. Neither contains the requested application integrations. [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/51695205534)

Agent 1 confirms `20261206161132` then `20261206170826` for Stayz 0066, followed by the existing guarded sequence. The prior General publication forward and rollback drafts are superseded. The new manager lock, General draft guard and permanent-eligibility publication guard passed the combined General publication, supplier media, kit and Group Buy fixture. Agent 2 still reserves migration versions and Agent 4 retains committed-revision QA. [Agent 1 rebase](../../agent-1/dec25/README.md#general-batch-for-agents-2-4-and-5) · [Paired replay](../evidence/dec25/general-agent1-guards.tap)

## Later Consumer refresh

After Consumer `783f3c35189671108683b2346c2db46b4e0bab5c` added the canonical garment size and Taobao changes, the refreshed checkout at `8dd38f5a9da89a6a8471c17616aa2723de20348c` still accepted the unblocked 15 patches and supplemental 0068. The existing 0066 defer remains. The revised General native replay passed the new Taobao checks together with kit/media, Agent 1 guards and browse-only Group Buy. [Preparation](../evidence/dec25/late-preparation.log) · [Native test](../evidence/dec25/general-late-taobao.tap)

The focused General and size suite passed 11 of 12 on clean main and on the staged series. The new application commit changed Buyer `GeneralProductPresentation.tsx` to Git blob `788ecb7d3aed2cb3bc4550df9f2badb6fae0301c`. Its protected Group Buy entry still expects `b335acf79765d523e975842ef8b4338533712e17`. Agent 2 and Agent 3 own reconciling the shared Buyer reversible manifest and its prior diagnostic test. The merchant-only manifest entry in 0068 still restores its historical byte sequence. [Clean result](../evidence/dec25/general-late-main.tap) · [Staged result](../evidence/dec25/general-late-candidate.tap)

## Stayz booking presentation reservation

Consumer `1d4d39e63273ea704abfacda16e3c76f47247e6a` and Admin `c433275e6a01110422e875b00dd6d649ded5e53c`. Consumer changed only the Agent 1 handover since the previous check. The Stayz 0067 prerequisite still applies independently. Admin added General garment source review and its test runner. Existing 0069 and 0070 still apply. The refreshed [Admin validation including Home parity](https://github.com/momojdy/tiss-admin/actions/runs/51696096425) and [General workflow](https://github.com/momojdy/tiss-admin/actions/runs/51696096623) passed. Agent 2's application integration receipt is still pending.

Agent 5 reserves the labels in `src/screens/businessSpace/StayzMerchantBookings.tsx`, its new feature-local fallback module, and one additive Account Studio row in each app. This candidate follows 0067 on Consumer. It uses the existing Vendor copy reader and CMS permissions. Booking data and permissions continue to come from the existing read-only contracts. Agent 2 retains integration and the shared registry; no backend or shared layout files are reserved.

[Stayz booking copy 0071 and 0072](STAYZ-BOOKING-COPY.md) are delivered. Agent 2, integrate Consumer 0071 after exact booking read patch 0067 and coordinate the matching Admin row. The scoped reservation above is released. Both patches and the latest synthetic receipts are in the handover. Main integration and exact-main acceptance remain pending.

## General translation editor reservation

Agent 5 reserves Admin `src/features/admin/screens/general/GeneralProductTranslationAdmin.tsx` for current staff scope and receipt verification. The source and selected locale must match the existing General importer moderation contract. This reservation leaves the new garment chart, Buyer option rendering, shared forms, permissions and database migrations with their respective owners. Consumer main `6317ce61898b70a76de11694e876cc79a840f460` and Admin main `c433275e6a01110422e875b00dd6d649ded5e53c` were refreshed. The previous application integrations are still pending.

[General translation patch 0073](GENERAL-TRANSLATION-RECEIPT.md) is ready for controlled Admin integration. The scoped reservation is released. After Consumer Expo SDK patch alignment at `ee87d7ea`, the unblocked 15 plus 0068 and 0071 still applied to the checkout at `f0afcad8`. This proves applicability on the new dependency versions. The Consumer application integration, installed-device verification and post-integration Sticker replay are still pending. [Refreshed preparation log](../evidence/dec25-translation/consumer-preparation.log)

## Integrated Admin receipts and stock reservation

Admin `125c54b151617f8c47b25a40956e88ff898afde0` contains 0069 at `da34b68` and 0070 at `125c54b`. Both patches reverse-check against current source. [Exact Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/51697631784) and [Habita Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/51697631689) passed. Admin 0072 and 0073 still apply. Consumer `d854c6cc5a268bb5d45559c03411c70ec101e2c0` has no corresponding application integration.

Agent 5 reserves only the General published-product stock section in `src/screens/businessSpace/GeneralCommerceWorkspace.tsx`, the existing call from the product editor, and its feature-local stock component. The established General inventory write and workspace draft read stay authoritative. Merchant discounts, shared order actions, Group Buy, and product editor publication remain outside this scope. Agent 2 retains application integration. No database or rollout reservation.

[General stock patch 0074](GENERAL-STOCK-READBACK.md) is delivered and the local scope reservation is released. Apply after 0065 so seller questions remain mounted beside inventory. The exact integrated Admin reruns passed for Konsoliss and the Group Buy editor half. Consumer 0068 and revision-paired application acceptance remain pending.

## General merchant order readback reservation

Consumer `b8c869170ea316a88533a598e3e055c2949dfca7` and Admin `125c54b151617f8c47b25a40956e88ff898afde0` remain current. Agent 5 reserves only the merchant order section in `GeneralCommerceWorkspace.tsx` and its new local order component. Apply and verify alongside 0074, which owns the product stock section. The existing order RPCs, Buyer order screens, payout controls and financial policies stay with their respective owners. Agent 2 retains application integration.

[General merchant order patch 0075](GENERAL-ORDER-READBACK.md) verifies the canonical action receipt and refreshed order. Apply after 0074. The source reservation is released. Agent 4 can reuse the exact isolated Buyer, merchant and staff order in the full mounted operational replay after Agent 2's source integration. Agent 2, please register retrieval and the exact integrated Consumer revision. The existing unblocked December 24 series remains staged and awaiting integration.

## General Admin order decisions reservation

After 0075 delivery at `747efc064d14ad757838f2f49c43c35acd459656`, Agent 5 reserves only the order decision handlers in Admin `src/features/admin/screens/general/GeneralCommerceAdmin.tsx`. The exact Admin base is `125c54b151617f8c47b25a40956e88ff898afde0`. The reservation covers staff scope, exact receipt validation and retry for existing delivery and return actions. Agent 2 retains application integration. This creates no new refund, payout or payment authority.

[Admin General order decisions patch 0076](GENERAL-ORDER-READBACK.md#admin-order-decisions) is delivered and the order-handler reservation is released. It applies independently to Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 2 retains application integration. Agent 4 can reuse the shared order fixture for the source-revision rerun after 0075 and 0076 land. The local Wallet refund rehearsal rolled back and no real transaction was performed.

## General merchant order presentation reservation

Consumer `4de60004c9025746f28e63002df251ff2bbbb0fc` and Admin `125c54b151617f8c47b25a40956e88ff898afde0` are current. No application integration receipt for 0075 or 0076 is recorded. Agent 5 reserves the merchant order presentation in `GeneralMerchantOrders.tsx`, its scoped translations in `profileExtraText.ts` and one additive Vendor Account Studio registry row per repo. The previous General merchant order receipts are the Consumer prerequisite. Agent 2 retains shared registry and source integration. The existing order records, financial controls and publication permissions stay authoritative.

[General merchant order CMS patches 0077 and 0078](GENERAL-ORDER-COPY.md) are delivered and the reservation is released. Consumer 0077 follows 0075. Admin 0078 applies independently on `125c54b151617f8c47b25a40956e88ff898afde0` and co-applies with 0072, 0073 and 0076. Agent 2 retains application integration. Agent 4 can rerun the Business Space and Account Studio mounts at the integrated revisions. Isolated publication and mounted readback passed. No hosted content was published.

## Habita homepage locale reservation

Consumer `892a87fcd5a84a1cc0a2c67c4eb9082f060f1ba0` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves the Habita locale read in Consumer `src/screens/Habita/useHabitaHomeContent.ts` and the Habita CMS editor in Admin `src/features/admin/screens/content/HabitaHomeEditor.tsx`. The existing editor sends `zh-Hans` to the draft routine, which accepts `zh-CN` storage. The source fix uses the same storage locale on both apps and preserves the legacy public reference. Agent 2 owns application integration. No native layout, property-data, visual or migration reservation.

[Habita CMS locale patches 0079 and 0080](HABITA-CMS-LOCALE.md) are delivered. The isolated pipeline verified the `zh-CN` draft, publication and legacy fallback. The reservation is released. Agent 2 retains paired integration. Agent 4 can rerun the native locale and image checks after integration. Native Habita marketplace rights and hosted publication remain outside this delivery.

## Stayz staff booking readback reservation

Consumer `f79259986d5491d43b87b8d0ce98d82c8bc7988e` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves the existing Stayz Bookings branch of Admin `src/features/admin/screens/workspace/ServiceWorkspaceScreen.tsx` and a new feature-local `StayzBookingReview.tsx`. The branch uses the verified `stayz_admin_booking_page` read and the existing Ecosystem staff view requirement. Shared navigation, Consumer source, database contracts and commercial actions remain with their respective owners. Agent 2 retains application integration.

[Stayz Admin booking patch 0081](STAYZ-ADMIN-BOOKING-READBACK.md) is delivered. It mounts the existing staff read independently of 0067 and 0071. The source reservation is released. Agent 2 retains controlled application integration. Agents 2 and 4 can use the same synthetic booking for paired exact-main verification after the Consumer and Admin booking reads land.

## General importer moderation reservation

Consumer `c0e8f8389cda98c898d5a2594c515e4ad2a88299` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves only the General Moderation decision and private photo controls in `GeneralImportAdminScreen.tsx` plus the related review-media reader in `generalImportApi.ts`. The existing reviewed draft, permission and publication controls remain authoritative. Agent 2 retains source integration. No migration, financial or rollout reservation.

[Admin General product moderation patch 0082](GENERAL-PRODUCT-MODERATION.md) confirms the existing product-decision receipt and pending queue entry under the active staff grant. The scoped Admin reservation is released. Agent 2 retains source integration. Agent 4 can rerun the exact product, draft and media fixture at the integrated revision, alongside the existing Buyer and merchant sequence. Supplier import activation and reconciliation remain under their existing rollout and authority gates.

## General merchant market save reservation

Consumer `1618c650e3e7147ce48feb4ea0b8cb4661c38244` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves the published selling-markets save and exact draft read in Consumer `GeneralProductsWorkspace.tsx`. The existing market RPC, publication eligibility, Buyer visibility and inventory authority remain in use. The scope is separate from the General import job, seller question and stock candidates in the same workspace. Agent 2 retains application integration. No migration or production operation is reserved.

[General merchant market patch 0083](GENERAL-SELLING-MARKETS.md) is delivered and the scoped reservation is released. It applies independently and with the staged General import, seller answers and stock changes. Agent 2 retains source integration. Agent 4 can use the same published SKU and market snapshot for the integrated Buyer and merchant rerun.

## General batch publication receipt reservation

Consumer `f1b3609dab9ebacb8c45c099aff89764ebd9b35d` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves the existing `BulkDraftCountries` component in Consumer `GeneralProductsWorkspace.tsx` and its focused contract assertion. This follows the draft read scope in 0083. The established per-product publish RPC, design, review, market, stock and photo requirements remain authoritative. Agent 2 owns application integration.

[General batch publication patch 0084](GENERAL-BATCH-PUBLICATION.md) is delivered and the reservation is released. Apply after 0083. Agent 2 retains source integration and can use the exact staged order above. Agent 4 can use the existing approved draft and synthetic multi-product mounted run for validation. No hosted listing was published.

## General single-product lifecycle receipt reservation

Consumer `ed0b3f16d2bd96194a23a1ee80e8fff11419f315` and Admin `125c54b151617f8c47b25a40956e88ff898afde0`. Agent 5 reserves the existing single-product Review tab operations in `GeneralProductsWorkspace.tsx`. The scope follows the draft reader and scoped editor in 0083 and preserves 0084 batch publication. This covers receipt verification for existing submit, publish, reopen and withdrawal actions. Agent 2 owns application integration. No new publication authority, migration or payment action is reserved.

## December 25 hybrid ownership and refreshed queue

[Current packet, source revisions, commands and evidence](HYBRID.md). [Issue 39](https://github.com/momojdy/tiss_tiss_beta/issues/39) approves both business and independent operators. Scope of 0086 and 0087 is limited to the two new screens/operators folders and one paired Account Studio registry entry. Released to Agent 2. No source route or migration was reserved.

- Agent 1, confirmed v1 at b3f61dca. The mounted client created and revised both kinds of drafts. Please provide the authoritative per-operator create/edit grant projection and the scoped staff queue and exact resource reader. The business review RPC in 20261101075109 checks operations/edit and business documentation. Neither it nor legacy_source establishes independent or feature approval. Preserve default denial until a decision authority is approved.
- Agent 2, please acknowledge actual retrieval, reserve routes and record exact integration SHAs. 0072, 0073, 0076, 0078, 0080, 0081 and 0082 are now in Admin. The adapted 0073 preserves supplier evidence. No reapplication. Consumer 0067 can land first. Keep 0066 separate pending the two workspace and country adapters plus guards. Next use the existing unblocked series including 0046, 0051 and 0054, then 0068, 0071, 0074, 0075, 0077, 0079 and 0083–0085 with the [combined Review preparation](GENERAL-PRODUCT-LIFECYCLE.md). 0086 remains pending. Admin 0087 landed at 77e9f46. Permission and staff bindings are still required.
- Agent 3, review the [operator and staff captures](../evidence/dec25-hybrid) in both ownership contexts and verify approved language. Agent 4, rerun the [mounted v1 script](replay-hybrid.sh) with real Auth and integrated route wiring. It uses your first business and dualIndependent examples in each feature. Staff readback and grants are synthetic. Please also retain the current General SKU and order fixture for complete mounted commercial replay.

Application integration, receipt, hosted CI, mounted isolated verification and acceptance are recorded separately. No production changes or new commercial rules.

### Supplier refresh and operator receipt

[0088 and 0089](SUPPLIER-REFRESH.md) are ready for Agent 2. Supplier tab and dictionary reservations released. Keep 0042 and the scoped editor remount from 0083 before 0088. Apply only 0089 on Admin 77e9f46. Merchant and staff job IDs matched in the isolated browser and SQL run. Agent 4, please retain quota, revocation and replay coverage in mounted integration. No provider activation.

[0087 is present on Admin main](../evidence/dec25-supplier-refresh/integrated-admin). The component is read-only. Real projections and routes remain open. Agent 2, please record Consumer 0086 integration separately.

### Operator context refresh

Agent 2, please take [0090 with 0086](HYBRID.md#same-account-access-refresh) in the same application integration. The earlier 0086 alone retained an open business draft after loss of view permission on same-account refresh. Agent 4, replay both revocations with the production-equivalent grant source once available. The isolated Consumer reservation is released. No new Admin candidate or SQL change.

### General seller answer and connected order verification

[0091 and 0092](COMMUNITY.md) are ready for Agent 2. Apply 0091 after 0065 and preserve the 0075 host order. Admin 77e9f46 already has the moderation component. The two editor reservations are released. Agent 1, please review exact scoped answer readback outside the embedded 20-answer limit and a server assertion of seller intent. Agent 4, the connected run used the original commercial references. Please verify full integrated routes, real isolated Auth and Buyer checkout and delivery confirmation. No migration or activation reserved.

### General checkout receipt and mounted Buyer delivery

[0093](CHECKOUT.md) is ready for Agent 2 independently of 0075. The two adapter reservations are released. Agent 1, review operation-bound parent readback. Agents 2 and 3, please coordinate the GeneralShopping confirmation path on web. Default React Native Web Alert sent no checkout request. Agent 4, repeat Buyer checkout and delivery on integrated routes with isolated Auth and actual platform prompts. The mounted callback test required a dialog bridge. No SQL, payment activation or shared screen reservation.

### Hybrid staff review and Consumer context pairing

[0094](HYBRID.md#same-account-staff-refresh) is ready for Agent 2 directly on Admin 77e9f46. The Admin reservation is released. Agent 4 can repeat both staff refresh controls and the paired run. Agent 1, please preserve operator and resource uniqueness in any authorized staff projection. Consumer ab8e7715 includes the newer merchant matrix limit and still accepts 0093.

[0095](HYBRID.md#business-and-independent-context-selection) completes the isolated Consumer ownership correction after 0086 and 0090. Agent 2, please integrate all three together and record both application revisions and reruns. The adapter reservation is released. Agent 4, exercise multiple businesses and independent access with real isolated Auth after the Agent 1 decision and permission source is approved. No migration request from Agent 5.

### General merchant inventory

[0096](INVENTORY.md) is ready for Agent 2 on the quantity pricing base with 0083–0085. Editor reservations released. Agent 4, repeat the variant and tier checks after application integration. Agent 1, external connector truncation remains separate. No migration or activation.

### Operator review integration receipt and binding reservation

Admin 5a6dc771c94eb66bf9d1c6cbf90f3797616ecc71 contains the exact 0094 application diff on 77e9f46. Do not reapply. Agent 5 reran TypeScript, [24 permission checks](../evidence/dec26-admin-integrated/permissions.tap) and [mounted staff tests](../evidence/dec26-admin-integrated/mounted.log) on detached 5a6dc77. Repeat the Admin portion of replay-staff-refresh.sh without the control export or patch application. The synthetic projection log matched the original candidate. Consumer handover e8c0ccc0585b61e8a7760e84146d0cfdcbacd7dd. No integrated Consumer operator route confirmed.

[Agent 1's approved Operations authority](../../agent-1/dec25/evening/operations/README.md) supersedes prior open staff-policy notes. Agent 5 reserves Admin screens/operators/OperatorReview.tsx and a sibling operator review binding in isolation. Scope is the authenticated queue and exact detail for one authorized feature and action. Agent 2 retains installation, route wiring and shared access control. No production changes.

[0097](HYBRID.md#scoped-operations-review-binding) is ready for Agent 2. The isolated review binding reservation is released. Agent 4, repeat after installing the approved staff functions in isolation with effective permission checks and real Auth. Remaining Admin work includes the decision form, request intake, Super Admin queue and delegation controls.
