# December 24 CMS and state delta

Current source follows the pins in [Integration](INTEGRATION.md). Existing IDs are from Agent 2’s interaction inventory. New routes without census IDs are identified by their source paths for Agent 2 to reconcile.

| Surface | Editable presentation and current source | Operational boundary and verification |
| --- | --- | --- |
| Published Works retry `WTX-GENERAL-C-a08f42e93bb6` | Existing Account Studio registry `dictionary.account.social.profilepublishedworks`. Consumer 0036 connects loading, unavailable, retry and gallery actions. 0052 adds the missing built-in locale fallback. | Owner, audience, moderation state, media access and reactions stay with the Creator services. Role and copy regressions passed. This increment uses the existing publication evidence. |
| Buyer and Business Space message actions, voice and keyboard | `src/lib/conversationText.ts` covers report prompts, recording permission guidance, playback failure and retry. The official picker already uses two published collection IDs and existing action locations. Keyboard return `WTX-SHARED-C-8f9ba0833d83`. Emoji tab `WTX-SHARED-C-aca7eeb7dd7f`. Proposed editor scope is the emitted labels and help only. | Actual permissions, recordings, credentials, status, private messages, access URLs and Unicode composition retain their existing authorities. The pinned source includes the shared privacy and voice changes. Admin Message Reports has the existing staff locale table. |
| General visual search and personalized discovery | `src/screens/Main/home/HomeVisualSearchView.tsx`, `VisualSearchLimitNotice.tsx` and `MarketSearchPresentation.tsx`. Candidate editor copy is camera and photo guidance, explanation of a quota and explicit retry or no-result states. Existing search copy and locale shape are the baseline. | Actual quota, media chosen by an account, per-account discovery preferences, relevance, live product photo identity and SKU detail remain source-authoritative. Coordinate the current Consumer source reservation before changing bindings. |
| General Favs and Footprints | Preserve existing Favs routes `WTX-GENERAL-FAVS-C-47190324642a` and `WTX-GENERAL-FAVS-C-74087daf50f5`. `GeneralFootprints.tsx` uses `footprintText` and local tab labels. Candidate editor scope is documented empty, unavailable, retry and instructional states. | Favorite memberships, removed history, account/market scope, private visits and saved layout preferences stay personal. Store data remains canonical. |
| Preview phone notification settings | `src/screens/Main/PreviewPhoneAlerts.tsx`. Preview help and recovery guidance are candidate editor fields. | `preview_inbox_phone` owns active state. Enrollment, phone identifiers, PINs, device tokens and provider credentials do not belong in CMS. |
| Sticker Studio `WTX-SHARED-C-b59321fa81de` and tile `WTX-SHARED-C-6324436f2026` | The official collection document governs Ti Wi and Mango names, item labels, ordering, icon, visibility and assets. | Recipient access, immutable old asset resolution, personal Favorites and Recent remain separate. See [cross-role replay](../dec21/STICKER-MERCHANT-READBACK.md). |
| General merchant vouchers `WTX-BUSINESS-GENERAL-V-dc04183b44d6` | Account Studio Vendor `dictionary.account.vendor.generalvoucherdrafts` covers market and campaign loading, unavailable reads and confirmed empty lists. | [Paired candidate verification](MERCHANT-VOUCHER-RECEIPTS.md#managed-voucher-state-copy) passed mounted and in the tracked CMS lifecycle. Voucher status, currency, values, funding, checkout and redemption remain operational. |

The proposed copy surfaces require isolated draft/save/publish/read-back and rollback before acceptance. Register keys and locale fallback tests establish only their recorded scope. Authored Home artwork and native validation remain separate.

### General fulfillment status presentation

`dictionary.account.vendor.generalfulfillment` adds nine managed Business Space loading, read failure, write recovery and confirmed save fields for delivery, pickup and shop availability. The Consumer and Admin registries match and retain the current default Vendor selection. Exact area fees, availability, service hours and address values are merchant operations. Market eligibility, display of verified fast delivery and permissions are server rules. [Patches and publication replay](GENERAL-FULFILLMENT-RECEIPTS.md#managed-fulfillment-presentation)

### General product questions and moderation

Business Space and Admin now have candidates covering loading, unavailable read, retry, empty, seller labels and receipt feedback in the existing General product question workflow. Titles, button labels and recovery instructions are presentation fields. Current candidates use local application copy. Questions, responses, verified purchase provenance, author roles, eligibility and moderation remain in the canonical General contracts. [Cross-role mapping](GENERAL-FEEDBACK.md)

### Stayz merchant availability

Existing Stayz Business Space listings gain read-only property availability. The panel distinguishes loading, failed reads, an empty month and empty hourly results. Those labels and occupancy explanations are local presentation. Property and reservation source data and workspace eligibility stay in the Stayz contracts. [Availability mapping and replay](STAYZ-MERCHANT-AVAILABILITY.md)

### Stayz merchant bookings

The existing Stayz Orders tab gains confirmed booking page and detail states. Loading, retry, confirmed empty, navigation and labels remain local presentation. The reservation UUID, property, status, dates, amount, room label and workspace membership retain their canonical authority. [Booking read evidence](STAYZ-MERCHANT-BOOKINGS.md)

## Evening Content Editor disposition

| Surface | Presentation authority | Operational authority |
| --- | --- | --- |
| General vouchers | Integrated Admin Account Studio `dictionary.account.vendor.generalvoucherdrafts` manages five market and campaign loading, unavailable and empty messages. Consumer patch 0059 reads them. | Funding owner, voucher amount and eligibility, code, limits, activation and archive stay in General commerce. |
| General fulfillment | Integrated Account Studio `dictionary.account.vendor.generalfulfillment` manages nine loading, error, recovery and confirmation messages. Consumer patch 0062 reads them. | Exact delivery fee, geographical service, store pickup, shop schedule and workspace permissions stay with the General settings and Buyer preview contracts. |
| General feedback and seller answers | Staff queue action labels and error or retry states use application locale copy. Business Space questions and answer states can be grouped in a future Vendor Account Studio dictionary for instructions, loading, confirmed-empty and receipt text. Authored translation and rendering for these additional fields remain open. | Question and review body, seller identity, moderator authority, verified purchase and moderation result stay in the General feedback contracts. |
| Stayz availability and merchant bookings | Business Space screen title, loading, error, no bookings, paging and date helper text map to future Vendor Account Studio Stayz presentation coverage. The current patches use local fallback copy. | Booking UUID, date window, mode, status, amount, property and workspace membership stay in Stayz reads. |
| Sticker and preference | Integrated Sticker Studio owns collection presentation and publication. Historical messages reference immutable artwork. Favorites and Recent use the personal picker preferences. | Messaging rights, staff publication grant and historical asset authorization use their existing contracts. |

[Evening replay and exact states](EVENING-CROSS-ROLE.md)
