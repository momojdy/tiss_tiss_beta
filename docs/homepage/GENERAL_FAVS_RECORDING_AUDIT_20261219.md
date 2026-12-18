# Favs shopping recording audit — 19 December 2026

Source: supplied 49.49-second screen recording, 510 × 1108, 30 fps. All 1,484 decoded frames were processed for image differences and frame hashes; the [frame ledger](FAVS_RECORDING_FRAME_LEDGER_20261219.csv) records every decoded frame. Visual review used time anchors, additional screen crops and transition review; the ledger is not a claim that a person individually inspected all 1,484 frames. Timestamps are approximate. The source is Taobao; Wantiss preserves analogous navigation and its own existing branding/presentation rather than copying Taobao's proprietary visual interface.

| Time | Observed interface / interaction | Wantiss implementation |
| --- | --- | --- |
| 0–2 s | Following feed; tally of product engagement; two linked products; reward coin dismiss confirmation with claim/confirm actions | Existing live Favs portrait and linked product routes; existing authenticated WalletPoints rewards panel. No copied coin amount or claim mechanics, because Wantiss has no corresponding campaign contract. |
| 2–6 s | Merchant post with multiple columns of products, linked promotion and engagement | Existing varied masonry-style Favs post layouts, real merchant publications, product and promotion links. |
| 6–10 s | Activity tab, launch/trial campaign with photos and comment CTA; seasonal tab | Existing Activity, Preview and Seasonal filters and real approved posts/comments. Trial registration is not implied by a comment; no separate sample-trial campaign system was verified. |
| 10–14 s | Hierarchical category selector, opens over feed and dismisses | Existing category chooser and real published categories, feed retains navigation. |
| 14–18 s | Filters for livestreams, purchases, special follows and frequently visited shops; loading and empty transitions | Existing Favs RPC uses live sessions, paid delivered orders, special follows, and visit days. Distinct loading/empty/error states. |
| 18–23 s | Offers tab; six products with offer amounts, price and sold labels | Real priced product cards and promotion data; no invented sale totals. |
| 23–25 s | Followed shops shortcut transitions to full screen, count, search, filter bar, status, category, sort, funnel, compact mode, per-shop visit and overflow | New General followed-shop route, with server-scoped shops/count and all listed controls. |
| 25–29 s | Recommended shops list, follow CTA, follower count, product strips, price, find similar | New recommendation tab with real authorized products, counts and follow actions; product detail and related-product routes. |
| 29–34 s | Followed tab again; status dropdown showing live/new/today/newly closed/not open; sorting by oldest/latest follow date | Status filtering with actual counts for new, last 24 hours, offers, live, unavailable and special follows; oldest/latest follow dates, activity, popularity. Unavailable shops remain manageable. No claimed merchant operating hours without a verified schedule. |
| 34–39 s | Expand compact to full display; four product strip; new-product dates, prices; sort selector remains anchored | Compact/expanded choices, dated products with real photos/prices; anchored controls. |
| 39–43 s | Frequent tab; product strips and shop follow, follower counts, offers | Frequent tab uses actual distinct visit days over 30 days, covers and prices, real follow and offers. |
| 43–46 s | Purchased tab, loading/empty view; filters | Paid delivered merchant orders and truthful empty/error states. |
| 46–49.49 s | Flash delivery shops: deliverable and frequently ordered filters/sorting, real store rows with delivery availability and order stats | Delivery tab is restricted to configured delivery areas matching user's saved market address and product currency, plus a frequent-orders filter (two or more completed purchases). No instant-delivery claim, restaurant ratings or monthly sales invented; user purchase history is computed from paid delivered orders. |

## Navigation and persistence

- Favs → Followed shops → existing merchant storefront → product → existing General purchase/cart, and back to the directory. Related product search uses the existing General results route.
- Directory accepts bounded server search and filters, pages in groups of 20, supports pull-to-refresh and preserves its mounted route when deeper screens open.
- Follow/unfollow, special follow and bulk operations use the canonical General preference contract; a database trigger clears special status on any unfollow. Visit days now record from any General storefront route.
- Recommendations use market-visible merchants the buyer does not already follow, not an unverified personalization model. Purchases use the buyer's real completed orders.
- General delivery is not a verified instant/restaurant delivery service; no unsupported financial reward, delivery SLA or transaction permission is added. Existing checkout, moderation and payment gates remain unchanged.
