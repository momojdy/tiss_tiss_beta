# General live search feedback and Footprints — 19 December 2026

Scope: customer General live shopping, the existing shop directory, search and the Me Footprints shortcut. No preview layouts or other features were changed.

## Owner-approved visual changes

- Directory tabs: Inter regular 400, 13.5 pt, 1 pt selected underline.
- A 0.3 pt neutral divider separates scrolling filters from their controls. Vertical adjustment sliders replace the funnel; the empty storefront uses a 0.78 pt stroke. Other shopping line controls use 1.05 pt.
- The live General, search and category source audit found explicit heavy weights in photo search and selected category labels. Those were reduced to 400. Existing General live-only typography normalization remains active for shared commerce styles. Existing preview styles are left intact.
- Me's History shortcut is now Footprints, with one original outline sole and five outline toes, 0.8 pt stroke. The shortcut was previously unwired. It opens a scoped live product history with existing product-detail navigation, back, clear, loading, error and empty states. The existing account/market-keyed, device-local 30-product history is reused; opened General details and showcase entry products now feed it. This is not cross-device history. Clearing Footprints clears only this device's browsing list.

## Search ranking and feedback

The new v6 RPC preserves v5 eligibility, currency, market and attribute filters. First-page search falls back to v5 if the learning request fails or exceeds its 3.5-second sub-budget; subsequent pages retain the same server snapshot. Expired snapshots restart a search rather than mixing rankings. Explicit price, sales and newest sorting keeps its original priority. Existing clients and suggestion searches remain compatible.

A server-generated session identifies a result snapshot. The UI records actual product clicks and bounded, measured visible impressions, never inferring impressions from returned results. A rating and reason bind to that session with an idempotent operation ID; optional written comments use the existing support workflow. No search-satisfaction ratings are ever shown as product reviews.

Relevance remains the largest score component. Category interest, follows, smoothed real engagement, verified delivered product reviews, recency, limited exploration and merchant diversity determine the remaining ranking. Feedback reasons influence the appropriate context. Rollout starts at 25% stable-account treatment, with a control cohort; disabled personalization uses the original v5 path. Settings can opt out or reset; the new data is private, actor/market checked, and inaccessible to anonymous callers or direct table clients. Rank snapshots are retained for up to one day, sessions for 30 days; the private staff aggregate requires at least 30 distinct accounts. No artificial records or engagement were inserted. This is an initial measured ranking policy, not an automatically trained model or staff dashboard.

## Verification and release gate

- TypeScript no-emit check passed.
- 43 focused tests passed, including tracked/legacy search requests, snapshot pagination, fail-open search, viewport visibility, scope, exact authorized source restoration and the existing shop-directory/search contracts.
- The broader locked appearance suite could not be certified in the scratch checkout: historical manifest files there lag the current main tree (15 failed, 58 passed in the combined run; updating one stale map exposed another). The new reverse-patch verification passed for all 13 modified existing source files; no older assertions were disabled. Re-run the full suite on a clean checkout of the final main commit.
- Supabase migration applied; read-only verification confirmed RLS, private grants, no anonymous access, authenticated RPC access, 25% rollout and retention scheduling.
- A live authenticated write-flow test with production fixtures was not performed. No synthetic live users or data were created. Before app rollout, run authenticated search, feedback, reset/opt-out and pagination against an authorized staging/dedicated test account; measure p95 latency and compare control and treatment. Verify the new native screen in light/dark appearance and on small devices. No app-store or OTA release was performed.
