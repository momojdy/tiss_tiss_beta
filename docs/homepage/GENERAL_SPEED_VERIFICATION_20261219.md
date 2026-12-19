# General live read performance — 2026-12-19

Scope: existing live General Favs and followed/similar-shop directory, Home search entry, Browse/New arrivals and other search results. Keep Wantiss appearance, live data, authorization, filters, current routes and recommendation feedback. No sample records, separate database, payment changes or new dependencies.

## Changes

- Reuse completed search results, discovery boards and suggestions for at most 30 seconds, in memory only. Account/session and market scope own the cache; errors and pending requests are not stored. Explicit retry, expired sessions and personalization changes invalidate the relevant data.
- Avoid the duplicate initial discovery RPC when the ranking board already returns the global suggestions. Independent manual suggestion refresh and failure fallback remain.
- Reuse fresh directory and feed snapshots; retain existing content during automatic refreshes, including return from a product. Manual refresh still communicates activity. Cold load and actual request failure retain their existing indicators and retry behavior.
- Cancel obsolete reads and invalidate the feed cache when follow preferences change. No authorization or checkout decision depends on the display cache.
- Optimize stable promotion pricing in both live search database functions by calculating each distinct product/base-price pair once and joining back to each SKU. Migration checks old body hashes and price invariants before changing the functions. Applied on the existing production project, recorded as migration 20261219092031. The two functions retain their original postgres/authenticated grants and security-definer setting.

## Verified measurements

Live accumulated statement averages before the change: Favs 570 ms; shop directory 434 ms; storefront 791 ms; search entry 2,506 ms; v5 search 5,350 ms (38 calls, maximum 7,823 ms). These are server statement durations, not device render timings. No v6 sample available.

In a read-only comparison of 3,858 active, published SKU rows, original and optimized pricing had zero missing, extra or differing rows; there were 838 distinct product/base-price pairs. In the measured pricing-only aggregate, the original elapsed time was 178.770 ms versus 26.399 ms optimized (about 85% reduction in this subquery, not overall search latency). Post-migration function hashes: v5 28996c366bb98d38dc1d7d3316948bee; v6 33fa8d1115b180706c101f060894aa0c. No customer writes, payment transactions or fabricated accounts were used.

Regression suite: 738/745 pass; all new latency/cache tests and protected source restoration checks pass. Seven existing legacy design-preview contract failures remain outside this task. Migration version integrity: 469 unique versions. Native-device cold/warm navigation timing and full authenticated acceptance require an existing authorized test identity/build. No paid simulator was started. A fresh request must still inform the customer of actual loading or failure. No guarantee of zero latency or end-to-end millisecond target is made without device measurement.
