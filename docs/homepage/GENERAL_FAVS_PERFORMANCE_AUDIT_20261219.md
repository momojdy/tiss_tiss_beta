# General Favs follow-up: performance, navigation and production data

This is a follow-up to [the recording audit](GENERAL_FAVS_RECORDING_AUDIT_20261219.md) and its 1,484-frame ledger. It does not replace the Wantiss visual design. No new demo catalogue, sample user, order, promotion, reward or review has been inserted.

## Video-flow reconciliation

- Feed portrait, four-image and multi-column posts; filter/category rail; shop and product links; engagement, comments, reporting, publication and special follows remain on the existing presentation.
- Followed shops opens the existing mounted directory, keeps navigation state on storefront/product/back, and displays the five video-inspired tabs (following, recommended, frequent, purchased and delivery). Search, category, status, sort, compact/expanded layout, follow/management and related product links continue to use the live contracts.
- All prices, photos, status counts, actual paid-delivered purchase counts, availability and configured delivery service areas are derived from authorized production records. No fabricated value is substituted for missing data.
- The reference's separate coin campaign/claim prompt, sample trial registration, instant restaurant delivery, restaurant operating hours and sales/ratings not supplied by Wantiss are not represented as working services. Existing WalletPoints, Preview/Activity, purchase history and configured General delivery remain the legitimate analogous features.
- This audit is a functional and source-level comparison against the recorded flows, not a native pixel-diff or a claim that Taobao and Wantiss are visually identical.

## Verified database latency

Production database, same authenticated buyer and market, same ordered returned identifiers before and after the migration. Times are individual server-side measurements, not p95 or device/network timings.

| Read | Before | After |
| --- | ---: | ---: |
| Favs feed | 947 ms | 107 ms |
| Following shops | 837 ms | 57 ms |
| Recommended shops | 832 ms | 45 ms |
| Frequent shops | 834 ms | 20 ms |
| Purchased shops | 840 ms | 19 ms |
| Delivery shops | 840 ms | 20 ms |

Eligible catalogue identifier hashes and counts also matched across CA (685), DO (684), HT (685), PH (0), US (685) for the tested actor. No market or account eligibility rules were relaxed. On a real shop with 633 eligible listings, first-page reads returned 30 listings for each sort: recommended 101 ms, newest 32 ms, low-price 162 ms, high-price 110 ms; the returned prices and membership matched the canonical card RPC. The deals filter correctly returned no rows for this test shop.

## Root causes and changes

1. Replaced repeated row-by-row catalogue visibility checks with one set-based canonical visibility rule. Storefront pages rank/filter before constructing detailed SKU JSON, and the directory includes its authorized product cards.
2. Created an authenticated batch preview media Edge Function. One request handles up to 30 listings and two ready images per listing. The client groups requests into at most two concurrent batches, deduplicates overlapping reads and temporarily caches signed previews per account and market. The full gallery is fetched only when needed.
3. Favs renders the first four posts and eight rail shops before completing the remaining assets. Returning to or refreshing an existing list retains the loaded pages; filter/account/market switches cancel or discard stale reads. The directory preserves its current results pending refresh. Read deadlines provide retryable states.
4. The Favs commerce host no longer needs to load the unrelated browse catalogue before opening an authorized shop route. Real checkout flags, market visibility and payment gates remain enforced; catalogue read readiness is not payment readiness.
5. Resolved existing lint errors in the Gatherz render helpers and ArtsLits verification script without changing their visual content.

## Deployment and verification

- Migration `20261218201843_wantiss_general_favs_fast_reads.sql` applied to the shared production Supabase project.
- Edge Function `wantiss-general-preview-media`, active v1, authenticates the bearer token explicitly using Supabase Auth before reading or signing private media. Its database function is executable only by service_role; tested anon and authenticated roles cannot call it. Three authorized listings returned six real media rows, invalid actor/market/photo limit returned zero. Signed URLs expire after five minutes; client cache expires earlier.
- General regression suite: 108/108 passing including batch concurrency/coalescing, account/market isolation, retry after signing failure, first-window loading and directory card reuse. Full TypeScript passed; Expo lint reports zero errors and 1,653 existing warnings. Full repository suite: 1,185/1,211 passed, with 26 failures also reproduced on the unchanged main baseline (the same test names, no new failures). These include historical preview source-lock contracts and merchant-product-editor fixtures; they are separate release blockers, not evidence that Favs itself failed.
- No native phone timing, real payment transaction, or store build was performed. Physical-device acceptance (cold/warm Favs, slow cellular network, tap and back on each directory tab, product photo loads and cart/checkout using the actual deployment flags) remains necessary before calling the complete flow release-certified. The backend timings do not imply a specific total screen-load time.
