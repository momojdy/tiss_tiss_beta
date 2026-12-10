# Master screen inventory

## WP-02 · Static census checkpoint

[Dispatch and presentation records](MASTER_SCREEN_INVENTORY.json), [source classification](SOURCE_SURFACE_CLASSIFICATION.json), and [interaction records](INTERACTION_INVENTORY.json) were first generated from the pair in the [preflight register](DEPENDENCIES_AND_BLOCKERS.md). The latest refresh records the Business Space first-workspace onboarding state and shared application controls. Run `node scripts/inventory-production-readiness.cjs ../tiss-admin --check` with both checkouts to verify that the snapshots match their source. Each record includes an audit candidate ID and its source location.

| Role | Source files | Files containing JSX | Dispatch declarations | JSX overlay call sites |
| --- | ---: | ---: | ---: | ---: |
| Consumer | 721 | 454 | 280 | 55 |
| Business Space | 18 | 14 | 29 | 4 |
| Goodies courier | 1 | 1 | 1 | 0 |
| Tiss Admin | 243 | 125 | 92 | 21 |
| Total | 983 | 594 | 402 | 80 |

The counters measure source declarations and call sites. Repeated mounts, aliases, tabs declared in two places, and state branches can point to the same destination. Admin includes 76 mirrored CMS representation sources and keeps them separate from the consumer app's route count. The lexical trace identified 934 files on literal entry import chains. The remaining 49 now have dispositions, including the active Metro web map substitute. Unique destinations and their role and state variants still need deduplication before they can replace the historical 342-page estimate. [Static dispositions and baseline](WP02_STATIC_ENTRY_RECONCILIATION.md)

### Source cross-checks

- Consumer Home is the fallback buyer route in [App.tsx](../../App.tsx). Business Space and Goodies courier are separate account-mode routes in that host.
- Marketplace `search` uses the general preview search screen or the dedicated `PreviewCartSearchScreen` when `fromCart` is true. Chromium verified both entries, result states, picture selection and return to the originating surface. The census records the dedicated mount as `search/from-cart`. [Marketplace trace](screens/WTX-MARKETPLACE-C-d2d1942d623c.md)
- Stayz registers 21 stack entries and five nested tabs. Count the `Tabs` container through its five children. Chromium verified the tab destinations, Filters modal, the Results and Property return path, and Home exit with the local API. [Stayz route trace](screens/WTX-STAYZ-STACK-C-241f9a53d84b.md)
- The full Buyer export opened Stayz from `Stays` in the Home carousel and restored Buyer Home on Back. Services, Habita, Rideza and Bidz each opened their source Home and returned after testing the unavailable state. Goodies opened from the carousel. [Buyer Home verification](WP02_BUYER_HOME_VERIFICATION.json)
- The Buyer route walk also verified Flyz, Woulib, Konsoliss, Arts & Lits, Gatherz, Glowz, Prezo and Frenzies through their existing Back controls. The Frenzies demo banner now follows the existing development flag and leaves Back reachable in the standard Buyer route. [Compatibility evidence](WP02_BUYER_COMPATIBILITY_VERIFICATION.json)
- Goodies history opened from the restricted Buyer shortcut, displayed the owner's existing order under Past and restored Wantiss Home on Back. An unrelated Buyer could read zero rows for that order. [Goodies history evidence](WP02_GOODIES_HISTORY_VERIFICATION.json)
- Goodies For You and submitted search used their own revalidation RPCs and opened the same original catalogue product. Both returned through Goodies Home to Wantiss Home. The discovery responses were fixture data. Market and product reads came from isolated PostgreSQL. [Discovery route evidence](WP02_GOODIES_DISCOVERY_ROUTE_VERIFICATION.json)
- My Activity's Notifications tab is an embedded entry. An owned Goodies order notification opened Order History, recorded the read in isolated PostgreSQL and returned to that same tab. The foreign notification stayed hidden. [Notification route evidence](WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)
- A conversation notification opened the expected thread and returned through the standalone Messages list to My Activity. Both the standalone Notifications and Messages Back buttons have accessible names. The conversation fixture uses isolated participant policies. [Conversation route evidence](WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)
- Buyer Saved opens the existing Stayz Saved and Gatherz Favorites destinations. Their two new host aliases retain separate Return checks and share the existing feature destination counts. [Collection evidence](WP02_BUYER_FEATURE_COLLECTIONS_VERIFICATION.json)
- Gatherz declares 40 feature route keys and the standalone host now records all 40 dispatches. The `ticket` and `tk` alias share the ticket details destination. The two Consumer host entries add entry contexts. [Source reconciliation](WP02_STATIC_ENTRY_RECONCILIATION.md)
- Buyer Me, Wallet Home and Wallet Recent Activity are distinct destinations. All, Money, Points and Transfers are filters within Recent Activity. Chromium verified the owner ledger, foreign denial, the Money and Points states, the retry and both Back actions. [Wallet evidence](WP02_BUYER_WALLET_ACTIVITY_VERIFICATION.json)
- Buyer Me opens the account's existing Wantiss ID view. Chromium verified the QR render and return using the tracked issuance and resolution functions in isolation. [Wantiss ID evidence](WP02_BUYER_ID_VERIFICATION.json)
- Tiss Admin registers 16 host entries, 7 authentication views, 12 Content Studio sections, 15 Goodies modules, 9 Konsoliss modules, 10 Potssy modules, 9 People switch cases plus its fallback, and 14 drawer keys. The added Feature Color Palette is a Content Studio section. Drawer keys `inv` and `rfd` share a renderer and require separate entry checks.
- The marketplace, Goodies, Stayz, Glowz, Gatherz, Prezo, Arts & Lits, Bidz, Services, Rideza, Habita, and Woulib source entries have initial host records. Dynamic sheets, steps, deep links and role-specific entry/return behavior need further tracing. Courier dispatch is recorded, with assignment and operational states still open.

The [runtime reconciliation register](RUNTIME_RECONCILIATION.json) links executed browser cases to the matching dispatch candidate. The [General authentication trace](screens/WTX-CONSUMER-AUTH-C-b7afa87d5047.md) records rendered public auth states and the [Marketplace cart-origin search trace](screens/WTX-MARKETPLACE-C-d2d1942d623c.md) records the cart stack and sheet controls. The [Business Space mount trace](screens/WTX-APP-MODE-V-3daefcbc0d32.md) maps 22 stack keys and five dock controls. The [Admin screen host trace](https://github.com/momojdy/tiss-admin/blob/74bd81e/docs/screen-host-census.md) resolves all 16 shell keys to their source entry points, gates and returns. The [blocker register](DEPENDENCIES_AND_BLOCKERS.md) and [state matrix](SCREEN_STATE_MATRIX.md) track the outstanding cases.
