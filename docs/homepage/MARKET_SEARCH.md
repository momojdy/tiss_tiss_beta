# Market search: autocomplete and results

The General catalogue now uses `wantiss_market_search_v2` for autocomplete and paginated product/shop searches. Apply the matching migration before releasing the mobile changes. Existing authenticated account and market visibility checks remain authoritative for suggestions, product cards and filters; the exposed RPC is security invoker and the privileged helper is in a private schema.

- Autocomplete debounces typing, cancels obsolete requests, shows actual catalogue and matching local history terms, and highlights the typed text. The optional cross-service RPC is independent; it cannot hide a successful General response. Exact-query submission remains available even when suggestions are absent or unavailable.
- Results use the existing General cover service, authoritative display prices and product/shop routes. The compact two-column/list presentation and filter panel retain Wantiss colors and Inter typography.
- The server applies relevance, newest, paid-delivered sales in the last 30 days, actual categories and color variants, stock and recent publication. Missing facet data is not fabricated; unavailable options are honestly indicated. Shops are represented once, by a matching product. Switching into a General filter uses the Products or Shops tab.
- Product/shop Back restores the query, selected tab, filters and layout. Shopping guide, gallery entry and feedback use their existing flows. Optional service discovery remains separate.
- Search uses the five existing account locales for interface copy. It does not translate or invent merchant-supplied catalogue titles, sales, discounts, colors or product images.

Verification: run the home search entry, shopping guide and General phase 4–8 Node tests, TypeScript check, and actual-component browser fixture. Production read-only smoke checks should cover an eligible signed-in account, a listed shopping market, a real query, suggestion selection, consecutive pages, restricted access, real facets where available, and real product/shop results. Verify keyboard behavior, image loading and navigation on a physical device before a native release.
