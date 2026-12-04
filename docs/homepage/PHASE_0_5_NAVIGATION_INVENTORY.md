# Phase 0.5 — Main homepage navigation inventory

Audit date: 2026-12-05 (Asia/Manila). Consumer source baseline [414b3ef](https://github.com/momojdy/tiss_tiss_beta/commit/414b3efad7348892378f7bdffd171d5773c3310e), admin editor inspected on main. Scope: all active Home controls, automatic interactions, gesture surfaces, host overlay, direct destinations and their relevant return/permission handoffs. Static source audit; not a runtime or full internal-feature acceptance test. No SQL writes, no code/UI changes, no deployment. Do not proceed to 0.6 without founder instruction. IDs below are documentation references, not new implementation IDs or final route architecture.

## Source anchors

- [Active Home](../../src/screens/Main/mainHomeScreen.tsx): 24 tabs; 26–27 search; 28–38 shortcuts and gesture; 39 teasers; 41 banner; 43 promo; 47 dock; 48 host component/scroll/feed; 49 styles. The similarly named mainMainHomePage.tsx is not active.
- [App.tsx](../../App.tsx): 87 buyer route union; 113–129 challenge overlay; 146–185 auth/account routing; 187–225 business/buyer mode; 227–250 auth session; 266–310 state and inbound deep links; 313–325 mode and inbox; 326–446 feature/host destinations; 447–489 settings/Me/Home; 568–585 safe area and outer overlay.
- [Phase 0.4 reuse register](PHASE_0_4_REUSE_AUDIT.md) supplies already-verified live backend prerequisites. This phase does not re-certify schema or permissions under impersonated roles.

## Status legend

Connected = callback reaches a real component, not transaction readiness. DEV = production callback withheld and destination branch guarded. Local = changes visual/local state only. Missing = no action or no route. Placeholder = visible noncommercial fixture. Candidate targets and acceptance conditions below are proposals for designated work packages; not new implementation or Phase 0.6 data design.

## Header and search inventory

| ID | Control | Current handler / effect | Proposed destination or behavior | Required access / dependency and return |
| --- | --- | --- | --- | --- |
| NAV-01 | Location pin | Pressable, no handler | Market/location selector | Authenticated buyer preference; GPS permission only on explicit current-location request; confirm/cancel, return to same channel; no delivery-address rewrite. P1. |
| NAV-02 | Favs | setSelected('Favs') | Favs channel | Own saved/follow data and privacy-safe merchant/creator content; same Home surface, preserve position. P2/13. |
| NAV-03 | For you | setSelected('For you'), default | Recommendation channel | Eligible listings; respect personalization setting; same Home. P2/13/14. |
| NAV-04 | Flash | setSelected('Flash') | Active flash channel | Real active offers, restrictions and stock; same Home. P2/11/13. |
| NAV-05 | Locals | setSelected('Locals') | Local discovery | Selected market, optional location permission, public eligible listings; same Home. P2/13. |
| NAV-06 | New Arrivals | setSelected('New Arrivals') | New listings channel | Published eligible listing timestamps; same Home. P2/13. |
| NAV-07 | Live + play glyph | setSelected('Live'); glyph part of same pressable | Live channel | Live-stream and moderation permissions; no demo streams; same Home. P2/13. |
| NAV-08 | Categories... | Pressable without handler | Universal category browser | Supported categories and release gating; preserve source Home. P2/13. |
| NAV-09 | Line scan icon | View/icon, no handler | Authorized scanner | Camera/gallery permission only upon use; existing QR resolution; product barcode lookup separate; cancel/back to source Home. P3. |
| NAV-10 | Text input | Local setQuery; native focus/edit; slogans hidden for nonempty text | Search text/suggestions | No camera/location permission for text; eligible search results, debouncing and error handling. P3. |
| NAV-11 | Camera icon | View/icon, no handler | Visual search image capture/picker | Camera/photo access when needed; consent, private upload, image matching; cancel/deny returns to Home. P3. |
| NAV-12 | search button | Pressable without handler | Search results | Nonempty validated query; release/market filters; back to query/scroll. P3. |
| NAV-13 | Keyboard submit | No onSubmitEditing/returnKeyType | Same submit contract as NAV-12 | No duplicate request or empty search; back restores query. P3. |

All 6 tabs currently share the same underlying body and only selected style changes; selected defaults to For you on remount. CMS labels must remain display copy, not route IDs. Flash bolt and Live play glyph are not separate actions. New Arrivals splits label into first word/rest; localized text layout needs verification.

## Feature shortcut inventory

Every CategoryItem is a Pressable with an onPress wrapper. Home dispatches via hard-coded source label, not CMS-renamed label. Collapsed row has five main items plus partial Stays; expanded has 15 entries, with Stays transitioning between states. Status is direct root route only; details remain phase-specific. All connected roots receive a host exit callback; this is not proof all in-feature back gestures work.

| ID | Source label | Home callback / buyerScreen | Destination component | Return and access / restriction | Status |
| --- | --- | --- | --- | --- | --- | --- |
| NAV-14 | Goodies | onGoodiesPress -> clear goodiesInitialRoute -> goodies | GoodiesHomeScreen -> GoodiesApp | onExit -> home, clears initial route; internal stack/sheet and hardware/edge back. Existing customer access check and feature eligibility. | Connected |
| NAV-15 | Woulib | onWoulibPress -> woulib | features/woulib/WoulibFlow | onExit -> home; root button exists. No service injected by host; preview/provider/routing constraints in 0.4. Location permission as required by future ride flow. | Connected, hold commerce |
| NAV-16 | Services | onServicesPress -> services | ServicesHomeScreen | onBack -> home; callback omitted outside DEV; branch AppError outside DEV. Preview only. | DEV |
| NAV-17 | Globiz | none | No corresponding host route | No return or permission contract; do not launch unrelated feature. | Missing |
| NAV-18 | Konsoliss | onKonsolissPress -> increment konsolissVisitId -> konsoliss | KonsolissHomeScreen | onBack -> home; keyed remount on Home tile entry; private shipment snapshot/auth scope; no booking/payment on tap. | Connected |
| NAV-19 | Stays | handleStayzPress -> onStayzPress -> stayz | StayzGuestScreen -> StayzApp | onExitToWantiss -> home; root Stayz header uses nav.goBack if possible else host exit; real client injected. Booking eligibility separate. | Connected |
| NAV-20 | Flyz | onFlyzPress -> flyz | FlyzHomeScreen | onBack -> home; results/details/passenger/payment and trips/deals/destination routes exist, commercial flight preview limitation. | Connected, hold fares |
| NAV-21 | Habita | onHabitaPress -> habita | HabitaHomeScreen | onBack -> home; callback omitted outside DEV; host branch guarded. | DEV |
| NAV-22 | Rideza | onRidezaPress -> rideza | RidezaHomeScreen | onBack -> home; callback omitted outside DEV; host branch guarded; distinct from Woulib. | DEV |
| NAV-23 | Frenzies | onFrenziesPress -> frenzies | FrenziesChallengeLayer / FrenziesHomeScreen | onBack -> home; tournaments/leaderboard and game eligibility; challenge demo overlay is separate gap. | Connected |
| NAV-24 | Arts & Lits | onArtsLitsPress -> artsLits | ArtsLitsHomeScreen | onBack -> home, shared menu returns; commercial catalog preview only. | Connected, hold commerce |
| NAV-25 | Streamz | none | No host route | Release/rights/entitlement and playback contract outstanding. | Missing |
| NAV-26 | Gatherz | onGatherzPress -> gatherz | GatherzStandaloneEntry | onExit -> home; internal stack/hardware back; host does not inject real repository, defaults to demo. | Connected, hold commerce |
| NAV-27 | Glowz | onGlowzPress -> glowz | GlowzEntry | onExit -> home via navigation provider; AsyncStorage injected; local seeded data. | Connected, hold commerce |
| NAV-28 | Prezo | onPrezoPress -> prezo | PrezoStandaloneEntry | onExitRequested -> home; internal hardware back; no repository injected, unconnected default. | Connected, hold commerce |
| NAV-29 | Top Up | none | No host route | Supported provider/account/market validation before top-up. | Missing |
| NAV-30 | Deals | none | No host route | Actual Dealz offer eligibility/claim contract outstanding. | Missing |
| NAV-31 | Bidz | onBidzPress -> bidz | BidzHomeScreen | onBack -> home; callback omitted outside DEV; host branch guarded. | DEV |
| NAV-32 | Lutz | none | No host route | Approved raffle/release/market eligibility required; no ticket purchase on tile tap. | Missing |
| NAV-33 | More | none | No host route | Proposed channel center, same Home context on exit. | Missing |

Count: 10 connected root callbacks in release, 4 DEV-only (callback plus destination guard), 6 absent dispatches. DEV tiles still render and look tappable; release press is a silent no-op. No global server release registry is consulted in Home dispatch. Existing feature access/business activation is not equivalent to platform release. Official copy Stayz/Dealz/Topup differs from internal labels Stays/Deals/Top Up; preserve IDs and asset keys until approved mapping. Sourcing+ and Wallet are not current Home grid tiles; no invented controls. More is utility, not a commercial feature.

## Teasers, campaigns, feed and bottom dock

| ID | Control | Current action | Proposed action / dependency / return |
| --- | --- | --- | --- |
| NAV-34 | Featured Picks image | console.log only | Actual selected listing/collection; valid listing ID and active editorial placement; back to Home. P10. Title/caption not independently tappable. |
| NAV-35 | Flash Deals image | console.log only | Real active deal/collection; authoritative amount/expiry; back to Home. P11. Title/caption not independently tappable. |
| NAV-36 | Voucher | Pressable no handler | Real eligible voucher details/claim; no financial effect before confirmation, back to Home. P12. |
| NAV-37 | Promo card 1 | Pressable no handler | Typed active campaign target with eligible listing/offer. P12. |
| NAV-38 | Promo card 2 | Pressable no handler | Same as NAV-37, separate placement ID. P12. |
| NAV-39 | Promo card 3 | Pressable no handler | Same as NAV-37, separate placement ID. P12. |
| NAV-40 | Announcement bar + chevron | Pressable no handler | Active notice destination or detail; whitelist target, no arbitrary link execution. P12. |
| NAV-41 | Floating promo message | Pressable no handler | Real campaign detail/claim with eligibility, idempotency and expiry. P16. Badge is noninteractive; no distinct Claim button currently. |
| NAV-42 | Floating promo close | dismiss animation then AsyncStorage timestamp | Keep close behavior, scope suppression by account/campaign; no claim on dismiss; no navigation. P16. |
| NAV-43 | Home logo | View, no press | On Home return-to-top/appropriate refresh; on other host pages return Home. P17. |
| NAV-44 | Showcase | Pressable no handler | Eligible public media/social discovery; no private moments/demo content. P17. |
| NAV-45 | Messages icon/label/badges | onMessagesPress -> messageHub | Existing My Activity hub opens Messages, back -> home; badges not separate action. Preserve actual counts/feature color; fix nested routing. P17. |
| NAV-46 | Cart | Pressable no handler | Universal cart aggregation interface; feature checkout remains separate; back to Home. P17. |
| NAV-47 | Me | onMePress -> me | Existing Me screen; Home logo -> home; account-only data. P17. |
| NAV-48 | Feed left item 1 (190 dp) | View, placeholder | Real typed listing detail with stable source ID, eligible and revalidated. P7. |
| NAV-49 | Feed left item 2 (250 dp) | View, placeholder | Same, independent ID. |
| NAV-50 | Feed left item 3 (200 dp) | View, placeholder | Same, independent ID. |
| NAV-51 | Feed right item 1 (250 dp) | View, placeholder | Same, independent ID. |
| NAV-52 | Feed right item 2 (190 dp) | View, placeholder | Same, independent ID. |
| NAV-53 | Feed right item 3 (240 dp) | View, placeholder | Same, independent ID. |
| NAV-54 | Host Frenzies challenge overlay body | Press -> frenziesChallenges via registered callback | HOLD: demo-driven count, not a verified notification; real authorized challenge only; source-aware return. |
| NAV-55 | Host challenge overlay dismiss gesture | Swipe up/right -> animate/dismiss | Preserve only for genuine eligible challenge; no state mutation of challenge acceptance on dismiss. |

NAV-36 through 41 are appearance-only offers/copy, not real claims. Home feed is six static Views, no tap, long press, save, share, video, impression, pagination or detail route. Future interactions must be separately implemented and tested.

## Gesture and automatic interaction register

| ID | Existing gesture / lifecycle | Source behavior | Verification / gap |
| --- | --- | --- | --- |
| G-01 | Header horizontal scroll | horizontal ScrollView; no indicator | Ensure no accidental channel tap while dragging; accessibility/focus/narrow screen. |
| G-02 | Main vertical scroll | ScrollView disabled while shortcut pan active, bottom padding 105; header/search/dock fixed | Scroll content not virtualized; check overlay coverage, native back, keyboard and safe areas. |
| G-03 | Shortcut horizontal capture | abs(dx)>6 and abs(dx)>abs(dy)*1.2; no initial capture | Preserve intentional horizontal-vs-vertical separation; test diagonal/tap/slow drag. |
| G-04 | Shortcut drag | progress clamped 0..1; incremental dx / 850; left expands/right collapses | Parent scroll lock true on grant, false on release/terminate; no lost lock after interruption. |
| G-05 | Shortcut release | vx*1000 < -200 expand, >200 collapse, else progress >=.5; 450ms settle | Verify both velocity and midpoint outcomes; repeated drag during animation. |
| G-06 | Shortcut cancellation | termination request false; onTerminate unlocks and settles nearest | Check OS interruption, navigation during drag, multitouch and parent responder conflicts. |
| G-07 | Shortcut layout/indicator | height 88->244, rows 78, indicator 10; indicator pointerEvents none | Indicator is not a button; tap-to-expand absent. Test narrow widths/orientation, transition hitboxes. |
| G-08 | Shortcut transitional hit-testing | collapsed active <=.3; expanded >=.15; full zone >.5; Stays always active | Overlap of active states .15–.3 is a potential hit-target conflict; verify in device, not a proven mis-tap. |
| G-09 | Teaser fade | 156->0 height, opacity 1->0; touch disabled after .85 | Preserve existing animation unless founder changes; Taobao reference differs. Verify no invisible active targets. |
| G-10 | Slogans | every 3800ms, 800ms slide; only visible for empty query | Decorative pointerEvents none; verify no focus stealing, reduced motion, unmount. |
| G-11 | Featured/Flash rotation | Featured rotates 2500ms / 400ms fade; Flash chooses random fixture on mount | Real offer consistency required; no random discount claim. |
| G-12 | Announcement rotation | 3000ms, text transition 500ms | Destination must match active visible notice when wired. |
| G-13 | Promo reveal | after 600ms then 500ms animation; message cycle 3000ms; CMS popup_enabled | No account/campaign eligibility; ensure overlay not blocking controls. |
| G-14 | Promo close | 500ms exit then persist global promoPopupDismissedAt; 8h window | Device-wide unscoped key and errors swallowed; repeat tap/campaign/account switch tests. |
| G-15 | Notification pulse | 850ms color cycle, 420ms down/up opacity; real count capped 99+ | Shared unread source candidate, preserve visual; no independent badge click. |
| G-16 | Pull-to-refresh | Absent | Short pull at top, retain content on failure; P9. |
| G-17 | Extended pull-down | Absent | Proposed channel-center access, threshold/release/haptic; P9/15. |
| G-18 | Infinite load | Absent | Bounded pagination, stable positions; P8. |
| G-19 | Home return-to-top | Absent | P17; define tap semantics without losing session/cart. |
| G-20 | Card long press/share/save | Absent | P7/14; eligible stable listing identity, no accidental navigation. |
| G-21 | Host overlay pan | captures abs(dx)>8 or abs(dy)>8; swipe dy<-70 or dx>100 dismisses in 180ms, else spring | top 54, height 94, zIndex 1000; can overlap header/search (source geometry), runtime conflict not measured. |
| G-22 | Android hardware/iOS back | Home and App.tsx have no host BackHandler stack for buyer route; feature-specific handlers exist | No global history restoration shown; test root back policy, gesture/keyboard/modal first, OS navigation. |
| G-23 | Accessibility | Home source has no explicit accessibility labels/roles/state for primary controls; icon-only controls and disabled routes not announced | Preserve design; meaningful labels/selected/disabled state, focus, large text, motion and screen-reader tests. |
| G-24 | Safe areas | Android host wrapper applies bottom inset; Home uses fixed 100 header, dock bottom 18, promo bottom 102 | iOS inset/narrow/keyboard and Android overlay alignment need devices. No visual redesign during audit. |

## Host route, return and state findings

1. Buyer Home is rendered after authentication and mode routing; getUser, approved courier roster and get_my_account_modes determine entry. Courier/business go to their workspaces. Startup explicitly shows Auth even with persisted session. Loss of session clears authenticated flag. A feature route is not proof of server authorization; require source-domain permissions, release/market and object ownership where relevant. Camera/gallery/GPS permission is requested only when those functions are used. No payment, location permission or merchant mutation solely on feature shortcut.
2. AppContent uses buyerScreen state and conditional returns, not a universal navigation stack. Home local state is remounted on return from destinations: channel -> For you, query -> empty, progress -> 0, scroll -> initial; promo and timers restart subject to dismissal key; CMS memory/cache persists separately. No saved Home scroll/channel/query/expanded-state contract or focus restoration. Confirm on devices. No automatic preservation should be claimed.
3. Direct feature root exits pass home, but nested return variables vary: inboxReturnScreen defaults messageHub; quickMenuReturnScreen defaults me; savedReturnScreen defaults goodies; businessRegistrationReturnScreen defaults gatherz. Existing Goodies product:ID and store:ID entry is reusable but exits home, not necessarily exact originating feed. Stayz host passes only onBack (no listing-specific initial target); other feature details not automatically reachable from Home. Unknown route falls through to Home rendering; avoid unchecked string casts.
4. Me route passes Home, QR, Wallet, Settings, Business Space callbacks only. Me's separate bottom dock has Home wired; Showcase/Messages/Cart/Me pressables have no handlers and message badge is hardcoded 1. Direct Home->Me->Home works in source but dock consistency is incomplete. Settings -> Me and addresses/account/security/details -> Settings. Me business registration call omits origin, defaults gatherz; cancel/back from registration can land in Gatherz rather than Me. Me Wallet callback does not set quickMenuReturnScreen, so stale origin risk; direct QR does not reset qrAutoScan. Record as cross-host follow-up, no changes outside Home.
5. Messages hub opens embedded Messages tab. Header Back -> Home, embedded detail hides hub header; Contacts/search/add actions supplied by child. Hub Notifications tab uses embedded NotificationsScreen. Host omits onNotificationNavigate, so fallback forwards only literal messages to standalone messages (drops conversation ID) and all other routes to standalone notifications (drops target/profile IDs). This is a confirmed source routing gap. Standalone notifications has more complete mapping for Goodies orders, friend profile and other allowlisted routes; do not treat it as hub success. Notification click should mark read only through authorized path and reach exact destination/ID or meaningful unavailable state. Back should restore actual hub tab/origin; no fake notification. Host standalone messages back clears conversation ID but not friend ID. Goodies/Konsoliss/Gatherz inbox callbacks also do not clear both IDs, unlike newer feature callbacks.
6. Existing QR destination handling: host buyer identity QR back -> Me; wallet QR back -> Wallet. Resolved vendor shop and buyer profile back -> Home; wallet recipient and Help Pay return -> Wallet. No Home scanner callback or origin context. VendorShopScreen is identity display with local favorite and empty catalog; not a ready generic merchant catalogue. Reuse verified token resolver, not a raw arbitrary URL; no transfer on scan. Host inbound QR/Help Pay/group invite uses pending state and auth, distinct from Home buttons; review buyer-mode/ownership and invalid/expired target behavior in integration package.
7. Global ChallengePlaceholder is outside Home at App root, shown for authenticated non-vendor (including buyer) with showChallenge initially true, count DEMO_CHALLENGES.length. Tap -> frenziesChallenges; swipe dismiss local. FrenziesChallengeLayer adds an inner instance on some Frenzies routes, creating possible duplicate overlay. Challenge inbox back -> frenzies, not original Home/source. This is a production blocker for fake notification and navigation/gesture overlap. No genuine server challenge event verified. Do not remove or redesign during audit.
8. DEV guards currently exist both in Home callbacks and App route branches for Services/Rideza/Bidz/Habita. Other preview routes are not DEV-gated at Home; must be assessed in 0.7. CMS copy/images do not control route dispatch; admin preview taps select editing targets, not consumer destinations. Existing editor has 20 shortcut label/image targets, 6 tabs, category link, slogans/search button, two teasers, voucher/banner1–3/notice, popup toggle/copy and dock labels/logo. No editable route/permissions/feature-release contract; keep action IDs in code, never execute CMS arbitrary routes.
9. Route to destination must revalidate stale/expired/deleted listing/offer, merchant suspension, feature release, market and account access. Denial should not silently appear as a working button. No commercial order, voucher redemption, booking, wallet transfer or other state mutation on route entry without appropriate confirmation. Define unavailable behavior in later package, not here.

## Prioritized follow-ups (not implemented)

| Severity for Home readiness | Finding | Package |
| --- | --- | --- |
| Blocker | Global demo Frenzies notification visible at host, wrong return/possible duplicate overlay | 0.7/17 and Frenzies integration |
| Blocker | 6 missing shortcut destinations, 4 silent DEV release tiles, additional ungated previews | 0.7/4 |
| Blocker | Entire listing feed has no real data or target | 5–8 |
| High | Embedded hub drops notification route/ID; stale inbox IDs possible | 17 |
| High | Host remount loses Home scroll, channel, search and expansion; no common origin/return contract | 0.6 design boundary / 2/8/17 implementation |
| High | Header search/scanner/market/category handlers absent; campaign presses inert | 1–3, 10–12, 16 |
| High | Me dock inconsistency and fixed badge; business/Wallet/QR origin gaps | 17 / relevant host integration |
| Medium | Transitional hitboxes, overlay/keyboard/safe-area and accessibility need real device validation | 4/9/19 |
| Dependency | Activity schema drift confirmed in 0.4, not a working history destination | designated migration reconciliation |

## Acceptance test matrix for later packages

- Each NAV-01–55: tap with supported and unsupported accounts/markets/features; exact destination or explicit unavailable outcome, no silent no-op, no duplicate route/mutation; back/cancel returns source channel/query/scroll where appropriate. For static or decorative controls verify intentionally noninteractive semantics rather than force navigation.
- Each G-01–24: slow/fast left/right, diagonal, partial/repeated/cancelled drag, tap without drag, keyboard open, nested scroll and overlay, Android hardware and iOS gesture, screen-reader, reduced motion, small/large devices, orientation; verify scroll lock always released.
- Auth/session changes, courier/vendor/buyer mode, sign-out/account switch while request/route open, denied/revoked camera/photo/GPS, unknown/expired QR, inaccessible/deleted merchant/listing/offer, suspended customer, no content/offline/stale response; no unauthorized data or action.
- Inbox: message with exact conversation ID, friend request/accept profile ID, Goodies orders, wallet/other target, invalid route, read failure, return to original hub tab; test badges and actual counts. Me: all host dock buttons and Business Space registration cancel/back, Wallet and QR return.
- Preview/DEV/release: test both DEV and release builds; no demo commercial listings or global fake challenge notifications, no direct/deep-link bypass. Real source feature still owns authoritative checkout. Admin label/image publication cannot change route IDs or permissions.
- No runtime tests were executed in Phase 0.5. These scenarios are requirements for implementation and final acceptance, not passed tests.

## Completion

Navigation inventory complete at source level for active Home and direct host handoffs. No functional/UI/admin/DB changes or deploy. No full internal feature button audit, new shared data architecture, implementation, or runtime certification. Update root README with status, link, evidence and next package. Stop before 0.6.
