# December 25 CMS and state changes

| Surface | Presentation authority and gaps | Operational authority |
| --- | --- | --- |
| Merchant Group Buy private drafts | 0068 and 0069 add Vendor Account Studio key `dictionary.account.vendor.generalgroupbuydraft` for setup, help, read failure, retry, unavailable variant, save, conflict and confirmed-state labels. Existing localized form labels remain in `generalGroupBuyCopy`. | Exact product, SKU, draft revision, eligibility, threshold, deadline, inventory, prices and campaign records come from the tracked General RPCs. |
| Buyer Group Buy browsing | Existing localized loading behavior, retry, title, countdown captions and disabled checkout copy stay under the Buyer Group Buy copy source. Reuse Agent 3's parent Product ID `WTX-GENERAL-C-3f562e4fe4b2`. Agent 2 assigns a dedicated subsection ID during integration. This batch adds the merchant editor. | Read scoped active offers from `wantiss_general_group_browse`. Eligibility and cutoff come from the server. |
| Merchant market selection | General Products Workspace currently owns saved-market labels, delivery readiness, conflict, retry and read-only published-state copy. A future paired copy selector can use those exact labels and existing editor state. | The published selection and visibility checks run through `wantiss_general_set_listing_markets`, the Merchant Manager allowlist and General catalogue/delivery predicates. |
| General supplier media and kits | Merchant copy can explain source identity, upload rights, pending media and recovery. Buyer labels for kit axes can be localized in catalogue presentation. Reuse the existing Admin import job and moderation screens. Merchant-authored kit values and supplier facts have their own catalogue provenance. | Merchant rights confirmation, uploaded media identity and aliases, supplier SKU IDs, stock, import status and staff decisions stay with the tracked records. |
| Stayz merchant bookings and integrated General commerce | 0067 presents the existing read states. Paired 0071 and 0072 register 16 labels in Vendor Account Studio and verify their localized loading, error, empty, paging and detail presentations. The shared Retry control continues to use the existing Business Space layout. The already integrated Admin voucher and fulfillment registry rows remain canonical for 0059 and 0062. | Booking dates, room, amount, identifiers, status, private data, counts and permissions remain operational. Voucher funding and redemption and delivery area state stay with the General contracts. |

[Implementation and publication evidence](GENERAL-AND-STAYZ.md)

## General merchant orders

`WTX-BUSINESS-GENERAL-V-f07d22d6147d` covers `general/orders`. Patch 0077 follows 0075 and connects nine static fields to Vendor Account Studio. Admin patch 0078 provides the matching selector. The CMS lifecycle passed five-locale publication and a French restore at version 3. [Registry and runtime results](GENERAL-ORDER-COPY.md). Exact address, order reference, tracking, price, proceeds, payment and fulfillment status stay server-authoritative. [Permission map, stable interactions and isolated evidence](GENERAL-ORDER-READBACK.md)

## Habita homepage locale

`habita.home` continues to own published homepage copy and artwork references. Consumer 0079 and Admin 0080 align Simplified Chinese with the `zh-CN` storage locale and preserve legacy published `zh-Hans` readback. The existing Admin grant controls draft and publication. Property facts, prices, inquiries and account preferences remain outside this content contract. [Paired locale evidence](HABITA-CMS-LOCALE.md)

## Stayz staff bookings

The existing Admin workspace and section selector cover `Stays → Bookings`. Patch 0081 adds staff-facing loading, retry, empty, paging and time-zone wording. Those are presentation candidates. Booking, merchant and property references, price, dates, statuses and staff grants are operational. Private booking metadata is outside the display. [Staff and merchant readback](STAYZ-ADMIN-BOOKING-READBACK.md)

## General product moderation

The existing Import → Moderation view at `WTX-ADMIN-GENERAL-IMPORT-A-ba2295548c5e` keeps review, retry and receipt explanations as local guidance. Patch 0082 does not put private images, media rights, supplier data, moderation decisions or publication permissions in an editable dictionary. [Exact staff, merchant and Buyer verification](GENERAL-PRODUCT-MODERATION.md)

## Hybrid operator views

0086 and 0087 share Vendor Account Studio key `dictionary.account.vendor.operatorworkspace`. [Registry payload and five-locale replay](../evidence/dec25-hybrid/copy.json). Existing Consumer feature anchors are WTX-GLOWZ-C-c3caefc547d3 and WTX-GATHERZ-C-7d133be21bb2. Agent 2 assigns route and interaction IDs at integration.

| Surface | Managed presentation | Protected data |
| --- | --- | --- |
| Context choice and recovery | choose, business, individual, none, retry, loading, denied, unavailable | Actor, eligibility, workspace and operator IDs. No implicit selection. |
| Service and event draft page | service, event, empty, revision, all, next | Kind, title, exact revision and UUID cursor from the authenticated projection |
| Creation, rename and confirmation | newService, newEvent, edit, title, confirm, back, changed, saved, uncertain | Create and edit grants, saved title, resource and confirmation |
| Staff application and resource inspection | Staff shell translation callback for headings, retry, ownership labels and error states. No customer-facing dictionary may set an Admin decision. | Authenticated staff identity, current feature permission, ownership, review state, revision and resource. Fixture reader pending a staff contract. |

No new image slot, pricing field or document editor was added. The tests use marked synthetic payloads. Locale routing and restoration passed. Linguistic and visual approvals remain outstanding.

## Supplier refresh 0088 and 0089

WTX-BUSINESS-GENERAL-V-6b6e081b6da9 Supplier tab reuses the Supplier imports dictionary from WTX-BUSINESS-SPACE-V-f420ab1869e6. Account Studio key `dictionary.account.vendor.generalimportjobs` now has 21 fields. Five new labels cover start, same-operation retry, read-only status check, unconfirmed receipt and reopening after completion. Existing job states, cancellation notice and reference label are reused. No merchant identifier, job or draft reference, operation key, authorization, supplier rights, stock, price, quota or actual job state is editable. [Isolated publication, rollback and previews](SUPPLIER-REFRESH.md).

Operator access refresh 0090 reuses the operatorworkspace loading, choose, denied, none and retry strings. Revoked records and titles are cleared during revalidation. No additional editable fields or permission settings.

## General seller questions 0091 and 0092

Vendor Account Studio key `dictionary.account.vendor.generalproductquestions` adds 17 fields for opening and closing, guidance, empty and error states, answer form and accessibility label, seller and verified-buyer labels, pending and rejected labels, submit, cancel, retry guidance, success and paging. The shared Retry control keeps its existing authority. The actual text, author classification, grant, status and market are server facts. [Mounted evidence and limits](COMMUNITY.md).

### General Buyer checkout and receipt recovery · 0093

GeneralShopping WTX-GENERAL-C-871d0b6aa827 covers checkout ed848cb6ae05, cart resume 98752b31907d, pickup resume b572ec125646, pay 6d72950138bd, fulfillment 4611bcca8ed7, orders f0ed9bf33dee and receipt 08e7268b133f. Each interaction uses prefix WTX-GENERAL-C-. Retain the existing unconfirmed-operation text, confirmation, cancel, resume, received and not-received labels as presentation. No new editor field or verified translations in this change. Preserve the server amount, currency, voucher source, rail, scoped pending operation, address, purchased SKU, status and action authority as protected data. See [mounted states and browser limitation](CHECKOUT.md#connected-results).

### Operator review queue · 0094

Glowz and Gatherz staff review reuse the existing refresh and failed-read labels through the translation hook. Access refresh returns to the initial queue state. Conflicting ownership uses the existing unconfirmed-record error. No new copy key. Operator identity, staff grant, workspace, title, revision and status remain outside the editor. Server review authority and staff locale integration remain open.

### Consumer operator context selection · 0095

WTX-GLOWZ-C-c3caefc547d3 and WTX-GATHERZ-C-7d133be21bb2 remain feature anchors. Conflicting owners use denied and retry under dictionary.account.vendor.operatorworkspace. Valid read-only workspaces use choose, business, individual and empty. The grant, owner identity, resource IDs, action visibility and staff scope stay protected. The fixture read English markers from the earlier locale lifecycle. No new authored translation or publication.

### Merchant inventory confirmation · 0096

General Products WTX-BUSINESS-GENERAL-V-6b6e081b6da9 adds an unconfirmed inventory message to the existing product editor recovery panel. Local English fallback only. Account Studio and approved translations are pending. Quantity scope, minimums, tier values, prices, supplier references, rights, stock and market permissions remain operational.

0097 reuses OperatorReview translation hooks for queues, details, refresh and read failures. Staff permission keys, review status, actor, application and resource IDs and revision remain protected. No new editor field.
