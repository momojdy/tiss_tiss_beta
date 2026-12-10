# WP-02 · Static entry exceptions

The literal-import census flagged 49 files for follow-up. These dispositions account for all 49 against the current app entry points. They describe how the sources contribute to the inventory. Route deduplication, conditional states and runtime walks are tracked separately. [Source records](SOURCE_SURFACE_CLASSIFICATION.json) · [Runtime evidence](RUNTIME_RECONCILIATION.json)

| Files | Disposition | Count |
| --- | --- | ---: |
| Consumer `src/components/NativeMap.web.tsx` | Active web platform substitute. The Metro resolver sends `react-native-maps` imports here on web. Count its parent destinations and their web map state. [Resolver](../../metro.config.js) · [Map contract test](../../tests/goodies-web-map.test.cjs) | 1 |
| Consumer `src/screens/Main/mainMainHomePage.tsx`, `src/components/CategoryIcon.tsx`, `src/components/MainDragCarousel.tsx`, `src/components/TeaserCard.tsx`, `src/components/TextSwitcher.tsx`, `src/data/categories.ts`, `src/theme/index.ts`, `src/theme/motion.ts` | Earlier Home tree and helpers. The current host loads `mainHomeScreen.tsx` and that screen uses `./home/MainDragCarousel`. [Current host](../../App.tsx) · [Earlier Home](../../src/screens/Main/mainMainHomePage.tsx) | 8 |
| Consumer `src/screens/Main/mainSetupRequiredScreen.tsx` | Screen with no current mount found. The current Business Space setup entry uses the application and workspace gate. Keep it in the inactive inventory. [Setup source](../../src/screens/Main/mainSetupRequiredScreen.tsx) · [Business Space mount](screens/WTX-APP-MODE-V-3daefcbc0d32.md) | 1 |
| Consumer `src/features/flyz/FlyzStandaloneEntry.tsx`, `src/features/frenzies/FrenziesStandaloneEntry.tsx`, `src/features/konsoliss/KonsolissStandaloneEntry.tsx`, `src/features/stayz/StayzStandaloneEntry.tsx`, `src/features/woulib/WoulibStandaloneEntry.tsx` and the 14 files in `src/screens/woulib/` | Alternate wrappers and the older Woulib subtree. The current Consumer host imports the feature implementations directly and uses `src/features/woulib/WoulibFlow.tsx`. Keep the alternate host references outside the current app destination count. [Current host](../../App.tsx) · [Alternate Woulib wrapper](../../src/features/woulib/WoulibStandaloneEntry.tsx) | 19 |
| Consumer `src/screens/ArtsLits/living-art/artrium-v73.ts`, `src/screens/ArtsLits/living-art/browser-runtime.ts`, `src/screens/ArtsLits/living-art/home-v73.ts`, `src/screens/ArtsLits/living-art/library-v73.ts` | Motion asset metadata and browser runtime support. These files declare no independent destination. [Motion assets](../../src/screens/ArtsLits/README.md) | 4 |
| Consumer `src/lib/homeFeatureSearch.ts`, `src/shared/featurePalette/menuDefaults.ts`, `src/test/Glowz/logic.test.ts` | Search and palette helpers exercised in tests, and a test source. The mounted Home search and palette controls have their own sources. [Home search contract](../../tests/home-feature-search.test.cjs) · [Palette contract](../../tests/feature-palettes.test.cjs) | 3 |
| Consumer `src/types/gatherz.ts`, `src/types/prezo.ts`, `src/types/glowz/booking.ts`, `src/types/glowz/provider.ts`, `src/types/glowz/state.ts` | Type declarations. Count the screen hosts that render these data shapes. | 5 |
| Consumer `src/screens/Konsoliss/konsolissLifecycleMessages.ts`, `src/screens/businessSpace/countries.ts` | Message and country data modules. They declare no destination. | 2 |
| Admin `src/features/admin/data/types.ts`, `src/features/admin/ui/index.ts` | Type declarations and a UI re-export barrel without a current routed mount. Components imported directly retain their own census records. | 2 |
| Admin `src/features/admin/goodiesConsumer/courierNavigation.ts`, `src/features/admin/lib/goodiesShortcutPolicy.ts`, `src/features/admin/lib/homeFeatureSearch.ts`, `src/features/admin/lib/homeSearch.ts` | Mirrored helper, policy types and search metadata. The Admin search/preview screens and Consumer courier host carry the respective runtime records. [Admin search contract](https://github.com/momojdy/tiss-admin/blob/main/tests/home-feature-search.test.cjs) | 4 |

## Historical count reconciliation

The historical 342 combined 293 Consumer pages, 26 Business Space and courier pages and 23 primary Admin pages. It excluded most overlays and Admin modules. Its per-feature totals were estimates and lack a complete list of stable source IDs. The current source census covers 479 dispatch declarations and 80 overlay call sites. The Business Space additions are 56 feature-specific wizard steps. Five Goodies step declarations have no active generic wizard path. The four dock panels retain their own IDs alongside the controls that open them. Shared hosts, repeated mounts and nested tabs still need deduplication to determine the number of independent destinations. [Business Space routes](screens/WTX-APP-MODE-V-3daefcbc0d32.md#workspace-route-entries) · [Listing wizard declarations](screens/WTX-APP-MODE-V-3daefcbc0d32.md#listing-wizard)

The existing Marketplace `search` key resolves to two different screens. The dedicated cart-origin screen has its own ID, `WTX-MARKETPLACE-C-d2d1942d623c`, with both the entry and return verified in Chromium. Stayz `Tabs` is a container for five children. Admin `inv` and `rfd` share a drawer renderer with different entries. These examples show which records can be joined and which distinct entry variants must remain visible while deduplicating. [Marketplace trace](screens/WTX-MARKETPLACE-C-d2d1942d623c.md) · [Stayz trace](screens/WTX-STAYZ-STACK-C-241f9a53d84b.md)

| Source route keys | Census treatment | Evidence |
| --- | --- | --- |
| Gatherz `ticket` and `tk` | One ticket detail destination. The Tickets carousel, receipt and group pass controls dispatch `ticket`. The `tk` branch is retained as a source alias without an identified active caller. | Both keys mount `GatherzTicketScreen` with the same parameter. [Entry](../../src/features/gatherz/GatherzStandaloneEntry.tsx) · [Route definitions](../../src/lib/gatherz/navigation.ts) |
| Gatherz grouped branches | The standalone host dispatches all 40 keys from its route registry. The grouped `all` and `msgs`, six social-action modes, and four ticket-action modes have their own dispatch IDs. Audit their different tasks through the shared renderers. | The census now expands literal array membership checks and parenthesized route conditions. A key-by-key comparison with `ROUTES` found no missing or duplicate Gatherz dispatch. [Entry](../../src/features/gatherz/GatherzStandaloneEntry.tsx) · [Route definitions](../../src/lib/gatherz/navigation.ts) |
| Gatherz `cs` and `sc` | Two rendered destinations. Contact support is a form. Case detail is a separate view with open, resolved and missing states. | With an ID, the shared renderer switches to the case view. The current form stores its response in demo state. [Support renderer](../../src/screens/Gatherz/GatherzUtilityScreens.tsx) |
| Services, Rideza, Bidz, Habita and Arts & Lits Help and Feedback | Ten entry aliases for the shared Help Center form. Record the default subject and feature return for each. Main Settings and Messaging open the same Help Center form and maintain their distinct returns. | Each feature mounts `SettingsDetailScreen` with `screen="help"`. The same renderer also hosts separate language, region and currency, notification, privacy and About destinations. [Buyer host](../../App.tsx) · [Settings details](../../src/screens/Main/mainSettingsDetailScreen.tsx) |
| Wantiss Wallet and Goodies add-card entries | One shared add-card implementation with two origin traces. The Goodies path applies its content labels, refreshes checkout payment options on save, and returns through its own stack. | The entries both mount `WalletAddNewCardScreen`. Payment mutations stay in WP-14 and the Goodies checkout package. [Buyer host](../../App.tsx) · [Goodies host](../../src/features/Goodies/GoodiesApp.tsx) |
| Frenzies `frenziesChallengeStatus` and `frenziesChallengeReady` | One challenge status destination with a ready state. Keep the ready state on the unresolved entry list. | Both keys render `FrenziesChallengeStatusScreen`. Only the status key had an active setter in the Buyer host source checked. [Buyer host](../../App.tsx) |
| Goodies `home` and `wantiss` | One Home renderer. Keep both keys and the embedded exit in the route trace. | Both mount `Home` with the same Back handler. `exit` invokes the embedded host callback. [Goodies host](../../src/features/Goodies/GoodiesApp.tsx) |
| Woulib current host and alternate standalone flow | Count the current feature host and its substates. Keep alternate source out of the current app count. | The Buyer host uses `src/features/woulib/WoulibFlow.tsx`. The alternate wrapper uses the separate `src/screens/woulib/` tree. [Buyer host](../../App.tsx) · [Alternate wrapper](../../src/features/woulib/WoulibStandaloneEntry.tsx) |
| Buyer Saved `stayzSaved` and `gatherzSaved` | Each is an additional entry to an existing feature collection. Count the Stayz Saved tab and Gatherz Favorites view once each. | Each alias opened the correct collection and restored Buyer Saved in Chromium. [Collection evidence](WP02_BUYER_FEATURE_COLLECTIONS_VERIFICATION.json) |

### Gatherz route classification

| Kind | Route keys | Count |
| --- | --- | ---: |
| PAGE | `home`, `explore`, `event`, `tickets`, `ticket`, `buy`, `rv`, `pm`, `ok`, `rc`, `ords`, `all`, `msgs`, `grp`, `favorites`, `moments`, `circles`, `ci`, `org`, `mp`, `mv`, `pst`, `inv`, `rp`, `mem`, `help`, `ha`, `cs`, `sc`, `prefs`, `notif`, `sh`, `send`, `claim`, `rf`, `dl` | 36 |
| STATE | `pf`, the demo Payment failure and recovery route | 1 |
| ALIAS | `tk`, a second selector for `ticket` with no identified active caller | 1 |
| DEV_ONLY | `dc` demo controls and `bs` demo scanner. Both are currently reachable through the local demo workspace. | 2 |

The role, admission condition, event ID and section filters provide variants within these route records. The ticket's enlarged QR is an overlay within `ticket`, with a separate open and close interaction. The 40 route keys exclude the two Consumer host entry aliases and the feature's local overlays. [Route host](../../src/features/gatherz/GatherzStandaloneEntry.tsx) · [Entry QR](../../src/components/gatherz/GatherzPassV2.tsx) · [Demo scanner](../../src/screens/Gatherz/GatherzScannerScreen.tsx)

### Prezo dispatch and rendered destinations

| Route or mount | Source disposition |
| --- | --- |
| `me` · `WTX-PREZO-C-eaeae058686b` | The selector forwards to the Waitlist renderer or the Orders renderer based on `tab`. The selector is a dispatch context. |
| `me/wl` · `WTX-PREZO-C-c3030e1e9783` | Waitlist page with its own entries, filters and offer actions. |
| `me/orders` · `WTX-PREZO-C-0115a3439c1d` | Orders page. Active, successful and failed show subsets of the order list. The overview and Saved variants have separate content and need their own rendered checks. |
| `policy` · `WTX-PREZO-C-7f16e9192ea3` | Default branch of the exhaustive route selector. Help opens Terms. Policy topic choices replace the parameters on the same page. |

The source reconciliation found all 18 `PrezoRoute` discriminants, with two explicit `me` renderer mounts. The Buyer host injects the unconnected repository by default. Its orders, waitlist and policy reads expose empty or unavailable states. [Route type](../../src/types/prezo.ts) · [Route renderer](../../src/features/prezo/PrezoRouteView.tsx) · [Repository](../../src/data/prezo/unconnectedRepository.ts)

### Glowz routes and local state

| Group | Source disposition |
| --- | --- |
| Root tabs | `home`, `explore`, `bookings`, `favs` and `me` each mount a distinct renderer. The Consumer `glowz` host entry opens the feature's root and provides the exit to Wantiss. |
| Non-root routes | `Provider`, `Booking`, `BookingDetail`, `Notifications`, `ChatList`, `Chat`, `SectionList` and `Recent` match all eight typed route names. Provider IDs, booking references and section selections supply entry variants. |
| List and booking state | Bookings status segments and Favorites selectors change the same list renderers. The Booking route's internal steps and the sheet host require their own surface reconciliation. |

The mounted app hydrates the existing prototype records through its local storage adapter. The initial records include sample appointments, favorites, notifications and a named demo profile. Those records establish local route fixtures and give no server authorization evidence. [Entry](../../src/features/Glowz/GlowzStandaloneEntry.tsx) · [Mounted routes](../../src/navigation/glowz/GlowzRouteView.tsx) · [Local seed](../../src/data/glowz/seeds.ts)

### Woulib mounted route group

| Candidate | Kind | Entry and return |
| --- | --- | --- |
| `WTX-WOULIB-C-35414cac9fdb` Woulib Home | PAGE | Wantiss Home opens the active `WoulibFlow`. Back exits to Wantiss Home. Chromium verified both. |
| `WTX-WOULIB-C-39aaa6131761` Find | PAGE | Share a ride and the search controls open the map with destination selection. A Nearby ride opens the same map with its destination selected. Back first clears a selected trip, then returns to Woulib Home. |
| `WTX-WOULIB-C-8fd2f74bac55` Offer | PAGE | Offer opens its existing pickup, destination, time, seats and fare form. Back returns to Woulib Home. Publish currently adds a local Upcoming row and returns to Woulib Home. |

Find uses one resizable in-page card. Record its destination selection, vehicle selection, searching, driver offer, declined, confirmed, on-way, arrived, riding and complete bodies as states of the same map, along with the local payment picker and collapse control. The mounted host falls back to the demo ride service. Chromium verified both initial Find states, the Offer validation and their routes back to Woulib Home. [Woulib host](../../src/features/woulib/WoulibFlow.tsx) · [Nested runtime](WP02_WOULIB_ROUTE_VERIFICATION.json)
