# Master screen inventory

## WP-02 · Static census checkpoint

[Dispatch and presentation records](MASTER_SCREEN_INVENTORY.json), [source classification](SOURCE_SURFACE_CLASSIFICATION.json), and [interaction records](INTERACTION_INVENTORY.json) were first generated from the pair in the [preflight register](DEPENDENCIES_AND_BLOCKERS.md). The latest refresh includes the paired Sentry source additions and the Business Space membership fix. The two added Sentry modules contain no JSX or navigation declarations. Run `node scripts/inventory-production-readiness.cjs ../tiss-admin --check` with both checkouts to verify that the snapshots match their source. Each record includes an audit candidate ID and its source location.

| Role | Source files | Files containing JSX | Dispatch declarations | JSX overlay call sites |
| --- | ---: | ---: | ---: | ---: |
| Consumer | 721 | 454 | 264 | 55 |
| Business Space | 17 | 13 | 28 | 4 |
| Goodies courier | 1 | 1 | 1 | 0 |
| Tiss Admin | 242 | 125 | 92 | 21 |
| Total | 981 | 593 | 385 | 80 |

The counters measure source declarations and call sites. Repeated mounts, aliases, tabs declared in two places, and state branches can point to the same destination. Admin includes 76 mirrored CMS representation sources and keeps them separate from the consumer app's route count. The lexical import trace follows literal imports and requires from the entry files. It identified 932 source files on an entry import chain and left 49 for further tracing. Import traversal can include inactive branches and alternate platform files, and it cannot resolve computed imports. The historical 342-page estimate remains unreconciled.

### Source cross-checks

- Consumer Home is the fallback buyer route in [App.tsx](../../App.tsx). Business Space and Goodies courier are separate account-mode routes in that host.
- Marketplace `search` uses the general preview search screen or the dedicated `PreviewCartSearchScreen` when `fromCart` is true. The census records the dedicated mount as `search/from-cart` with an explicit source link. Its cart return and entry states still need runtime reconciliation. [Marketplace host](../../src/screens/Main/home/discovery/HomePreviewJourney.tsx)
- Stayz registers a stack and five nested tabs. The stack's `Tabs` entry is a container and requires deduplication from the nested tabs. Filters has modal presentation. [Stayz stack](../../src/screens/Stayz/stayzRootNavigator.tsx) · [Stayz tabs](../../src/screens/Stayz/stayzTabNavigator.tsx)
- Tiss Admin registers 16 host entries, 7 authentication views, 12 Content Studio sections, 15 Goodies modules, 9 Konsoliss modules, 10 Potssy modules, 9 People switch cases plus its fallback, and 14 drawer keys. The added Feature Color Palette is a Content Studio section. Drawer keys `inv` and `rfd` share a renderer and require separate entry checks.
- The marketplace, Goodies, Stayz, Glowz, Gatherz, Prezo, Arts & Lits, Bidz, Services, Rideza, Habita, and Woulib source entries have initial host records. Dynamic sheets, steps, deep links and role-specific entry/return behavior need further tracing. Courier dispatch is recorded, with assignment and operational states still open.

The [runtime reconciliation register](RUNTIME_RECONCILIATION.json) links executed browser cases to the matching dispatch candidate. The [General authentication trace](screens/WTX-CONSUMER-AUTH-C-b7afa87d5047.md) records rendered public auth states and the [Marketplace cart-origin search trace](screens/WTX-MARKETPLACE-C-d2d1942d623c.md) records the cart stack and sheet controls. The [Business Space mount trace](screens/WTX-APP-MODE-V-3daefcbc0d32.md) maps 22 stack keys and five dock controls. The [Admin screen host trace](https://github.com/momojdy/tiss-admin/blob/74bd81e/docs/screen-host-census.md) resolves all 16 shell keys to their source entry points, gates and returns. The [blocker register](DEPENDENCIES_AND_BLOCKERS.md) and [state matrix](SCREEN_STATE_MATRIX.md) track the outstanding cases.
