# Phase 0.6 — Shared Wantiss homepage data architecture

Date: 2026-12-05 (Asia/Manila). Status: architecture specified, implementation pending. Consumer baseline [89fa1fa](https://github.com/momojdy/tiss_tiss_beta/commit/89fa1fa5691bbcf7fea2dec034d7c767010222f4); admin baseline [f5054e8](https://github.com/momojdy/tiss-admin/commit/f5054e83de440375fa9ee7d0552d5c8d33db4aa4). Only documentation authorized. No code, UI, migration, database write, Edge deployment, new dependency or feature release. This is a governing technical design for later packages, NOT a declaration that the proposed contracts exist. Names are logical, not actual tables, endpoints or installed modules. Proposed policy choices and numerical targets require validation/approval where noted. Stop before 0.7.

## 1. Evidence and scope

- [Root README](../../README.md) records 0.1–0.3 source/CMS/live metadata audit; [0.4 reuse audit](PHASE_0_4_REUSE_AUDIT.md) and [0.5 navigation inventory](PHASE_0_5_NAVIGATION_INVENTORY.md) are the primary inputs. Preserve NAV-01–55 and G-01–24 identifiers for acceptance tracking.
- Rechecked both main heads, [Home CMS contract](../../src/lib/wantissHomeContent.ts), [Home hook](../../src/lib/useHomeContent.ts), [public CMS client](../../src/lib/wantissCms.ts), admin matching contract (both blob dcec6fd16a223d2d296fe17ad2ad3a5991ceb98e), [Goodies catalogue](../../src/features/Goodies/store.ts) lines 185–249 and [Stayz adapter](../../src/screens/Stayz/stayzSupabaseApi.ts). Goodies loads full catalogue into mutable globals; Stayz reads whole view then filters unavailable dates. Neither is a universal bounded feed API. Existing Home copy fallback includes unverified offers.
- Read-only live metadata recheck: Goodies product has numeric price, stock, review_status, is_available, restriction and updated_at; no per-product currency column. Store schedule has business/store identity, country, city, is_live and updated_at. Stayz listing has currency, published and updated_at. User settings contain language, region, currency and privacy preferences. Exchange rates have currency pair, expiry and is_active. No wantiss.home CMS records; to_regclass(public.wantiss_activity) remains null. Previous activity migration gap stays outstanding. Do not assume timestamp fields are complete publication versions, price currency or every eligibility rule has been verified.
- Scope: Home discovery, channels, search, media, promotion placement, context, shared UI state, route contract, security and operational boundaries. No redesign of feature internals, ranking policy approval, global release decisions, final database DDL or implementation of 0.7/0.8.

## 2. Architectural decisions (ADR register)

| ADR | Decision | Rationale / alternative rejected |
| --- | --- | --- |
| H-01 | Existing Supabase/Auth and feature domains remain authoritative | No second identity, wallet, pricing, stock, booking, refund or order system. Home reads; explicit actions delegate to owning service. |
| H-02 | One server discovery interface with feature adapters and a derived private candidate index | Avoid client fan-out, whole-catalogue downloads and duplicated business data. For Goodies pilot, bounded source query may implement same interface until derived index is justified/ready. No separate external search service for MVP. |
| H-03 | Live eligibility at serve and action time, independent of cached/indexed candidates | Index accelerates discovery, never authorizes access. Membership RLS may expose own draft inventory; explicitly project eligible consumer records. |
| H-04 | Typed stable identities and allowlisted destinations | CMS labels and arbitrary URLs cannot grant routes. Feature source ID is immutable; use feature+kind+source ID uniqueness. |
| H-05 | Context separated into identity, account settings, shopping market, optional geography and delivery context | Diaspora shopping in Haiti must work without changing physical country, default address or account identity. Do not repurpose region without approval. |
| H-06 | Bootstrap, per-channel feed/search and destination resolution separate | Slow feed does not block header/content; partial failures explicit. No N+1 listing requests or repeated all-feature queries. |
| H-07 | Server-defined bounded cursor and stable ranking generation | No offset paging on mutable ranked results, no duplicate rows or infinite cursor loops. Refresh replaces generation; append only continues it. |
| H-08 | Privacy-aware relevance, rule-based first | Hard eligibility before ranking; opt-out excludes personalized signals; no invented popularity/discount. ML and ranking weights deferred. |
| H-09 | Session-scoped private cache and source-aware return token | Preserve browsing state while preventing cross-account or cross-market leakage. Reuse request gates, not global mutable Goodies store. |
| H-10 | Existing CMS for presentation; validated versioned placement manifest for business references | Admin cannot author independent commercial price or bypass source eligibility. Preserve content versions, permissions, financial settings and translations. |
| H-11 | Read-only default, explicit narrowly scoped mutations | Opening Home/scrolling/searching never charges, reserves, claims, changes address or writes financial records. |
| H-12 | Fail closed for unknown release, authorization, private data or price claims | Known-safe generic branding can load without data; no fallback to demo content, fake offers or stale permissions. Phase 0.7 finalizes release policy. |

## 3. Component/service boundaries

Consumer existing presentation -> Home controller -> context, content, channel/query resource, navigation, cache -> authenticated API -> eligibility + adapter registry + candidate lookup + ranking + placement resolver -> source domain tables/views/RPCs. Tiss Admin -> draft/publication service -> presentation/placement versions; runtime still checks eligibility. Source change -> candidate index update/invalidation -> next read; source checkout -> existing financial flow. Shared unread hook remains separate, not in discovery payload. No service-role credential in either client. Do not mount a feature screen to populate Home. Do not write feature state from feed render.

Logical modules (future file paths, not created): home/contracts, home/api, home/context, home/sessionState, home/cache, home/requestGate, home/navigation, home/adapters, home/selectors; presentation extraction belongs to 0.8. Keep existing Home component/branding and shortcut animation; use props/hooks boundaries, not giant new screen. Keep API schemas/version fixtures shared or mirrored with parity test across consumer/admin/backend; do not blindly share platform-specific code.

## 4. Shared wire contracts (v1 proposal)

All data below are illustrative type definitions, not new TypeScript code committed to src. Strict runtime validation of request/response, enums, limits, optional fields, time and decimal ranges; unsupported version returns safe error; additive optional fields backward compatible, breaking change new version. Dates UTC ISO-8601 with source timezone where schedule matters; money uses exact integer minor units as decimal string and currency/exponent validated server-side, not JS floating point math. UUID is not assumed for every feature; source IDs opaque bounded strings. Missing is distinct from zero/false.

```ts
type FeatureId = 'goodies'|'woulib'|'services'|'globiz'|'konsoliss'|'stayz'|
  'flyz'|'habita'|'rideza'|'frenzies'|'artsLits'|'streamz'|'gatherz'|'glowz'|
  'prezo'|'topup'|'dealz'|'bidz'|'lutz'|'sourcingPlus';
type ChannelId = 'favs'|'forYou'|'flash'|'locals'|'newArrivals'|'live';
type Locale = 'en'|'fr'|'ht'|'es'|'zh-Hans';
type Kind = 'product'|'merchant'|'service'|'property'|'rental'|'flight'|'event'|
  'auction'|'preorder'|'shippingOffer'|'voucher'|'tournament'|'raffle'|
  'media'|'liveStream'|'topupOffer'|'rideOffer';
type Ref = { feature: FeatureId; kind: Kind; sourceId: string };
type Money = { minor: string; currency: string; exponent: number };
type DisplayPrice = {
  kind: 'exact'|'from'|'range'|'currentBid'|'quoteRequired'|'free'|'unavailable';
  amount?: Money; max?: Money; unit?: 'item'|'night'|'hour'|'day'|'ticket'|'cbm'|'service';
  basis?: string; observedAt: string; validUntil?: string;
  indicative: boolean;
  conversion?: { amount: Money; rateRef: string; asOf: string; expiresAt: string };
};
type Media = { id: string; type: 'image'|'video'; width: number; height: number;
  thumbnailUrl?: string; previewUrl?: string; alt?: string; version: string;
  expiresAt?: string; access: 'public'|'authorized'; posterUrl?: string };
type Target =
  | { type:'feature'; feature: FeatureId }
  | { type:'listing'; ref:Ref }
  | { type:'channel'; channel:ChannelId }
  | { type:'category'; categoryId:string }
  | { type:'placement'; placementId:string; version:string }
  | { type:'utility'; name:'search'|'scanner'|'channelCenter'|'showcase'|'cart'|'messageHub'|'me' }
  | { type:'conversation'; id:string }
  | { type:'buyerProfile'; id:string }
  | { type:'featureAction'; feature:FeatureId; action:string; objectId:string };
type Listing = {
  ref:Ref; sourceRevision:string; title:string; summary?:string; categoryIds:string[];
  merchant?:{ publicId:string; displayName:string; verified?:boolean };
  media:Media[]; price?:DisplayPrice;
  availability:'available'|'limited'|'scheduleRequired'|'quoteRequired';
  marketIds:string[]; localityLabel?:string; distanceMeters?:number;
  publishedAt?:string; sourceUpdatedAt:string; observedAt:string; validUntil:string;
  ratings?:{ subject:'listing'|'merchant'; value:number; count:number };
  activity?:{ kind:'sold'|'booked'; count:number; asOf:string };
  badges?:{ kind:string; text:string; expiresAt?:string }[];
  offerRef?:Ref; deadline?:string; target:Target;
  // discriminated by feature/kind: strictly validated allowlisted public attributes only
  details?: Record<string, unknown>;
};
type FeedEntry =
  | { type:'listing'; entryId:string; listing:Listing }
  | { type:'editorial'; entryId:string; placementId:string; contentVersion:string;
      title:string; media:Media[]; target:Target; validUntil:string }
  | { type:'sponsored'; entryId:string; placementId:string; listing:Listing;
      disclosure:'sponsored'; validUntil:string };
type FeedRequest = { v:1; channel:ChannelId; contextRevision:string;
  limit:number; cursor?:string; filters?:{ categoryIds?:string[]; features?:FeatureId[] } };
type FeedPage = { v:1; requestId:string; contextRevision:string; generation:string;
  serverTime:string; entries:FeedEntry[]; nextCursor:string|null; hasMore:boolean;
  coverage:'complete'|'partial'; unavailableFeatures?:FeatureId[]; validUntil:string };
type ApiError = { code:'AUTH_REQUIRED'|'FORBIDDEN'|'MARKET_UNAVAILABLE'|
  'CONTEXT_CHANGED'|'CURSOR_EXPIRED'|'INVALID_REQUEST'|'UNAVAILABLE'|
  'NOT_FOUND'|'RATE_LIMITED'|'TEMPORARY_FAILURE'|'UPGRADE_REQUIRED';
  retryable:boolean; requestId:string; retryAfterSeconds?:number };
```

Contract invariants: no raw SQL table names, private IDs except authorized opaque routing identifiers, account details, ledger, full addresses, internal reasons or arbitrary href in listing payload. A listing ref's serialized key is collision-free tuple encoding, not concatenation with ambiguous separators. entryId unique per feed generation, stable across re-render; commercial dedupe by Ref except intentionally labeled placement policy approved later. More is utility, Wallet is host utility, not discovery merchant feature. Alias mapping Stays->stayz, Deals->dealz, Top Up->topup and Arts & Lits->artsLits is explicit; keep existing CMS slug aliases for compatibility. Target.action is validated against per-feature enum, never arbitrary callback name. No universal URL to privileged screen. Listing.details is allowlisted schema per pair, not a dump of row JSON; unknown pair omitted. Media dimensions actual metadata, not invented; unknown ratio may use neutral layout fallback, not a fake photograph. Price exact/from/range/currentBid requires amount; range max same currency/unit and >= min; free only explicit source-authorized zero offer; quoteRequired/unavailable has no fabricated zero. Missing rating/count hidden; merchant rating never mislabeled item rating. Deadline and offer expiry server-owned. Availability unknown or inaccessible excluded unless explicit valid quote/schedule-only source contract. Public editorial/media obey same privacy/access rules; not a bypass.

## 5. Context and preference ownership

| Field | Authority | Rule |
| --- | --- | --- |
| Auth subject, buyer mode, account access | Supabase session + existing account mode/access RPCs | Server derives identity; never accept userId from feed request as authority. Existing host remains. |
| Language | user_settings.language + wantissLocale | Normalize five locales; fallback to safe English presentation only, not offers. |
| Display currency | existing user_settings.currency and profiles.preferred_currency | Resolve precedence/dual-write reconciliation in P1; no conversion inferred from preference. |
| Account region | user_settings.region | Existing setting retained; meaning not automatically shopping market. |
| Shopping market | server-validated market ID, explicit customer choice | Proposed separate logical preference if existing region semantics differ; final schema P1/0.7. Never silently GPS-switch; cross-border browsing allowed only supported markets. |
| Optional current place | permission-granted coarse location/context | No mandatory GPS, no continuous tracking for Home. Minimize precision, no coords in analytics or cache keys/logs. |
| Delivery context | selected owned address / explicit target locality | Resolve by owner-scoped source; no default address change on market selection. Separate delivery quote after feature flow. |
| Privacy | existing user_settings.privacy_preferences | Server enforces current opt-outs; preferences are not authorization; unknown consent -> nonpersonalized and no optional telemetry. |
| Release/eligibility revision | server policy and feature access state | Interface only in 0.6; phase 0.7 defines registry/release status, defaults and operator controls. |
| Context revision | server opaque revision bound to session/account + effective market/locale/currency/filters/privacy/release/delivery context | Client uses for request/cache invalidation; never credential or access token. Reissue on relevant changes. |

Context response: effective market, supported-market summaries, locale/currency, optional sanitized locality, effective privacy flags, capability decisions (available/unavailable + safe reason), contextRevision, serverTime, validUntil. No raw device coords/address on feed response. Market list is commercial policy, not countries.ts. Unsupported selection rejected without destroying prior selection. Explicit confirm saves choice; cancel no write. No implicit sale, delivery promise or booking based on market. Example: diaspora physically in Canada, shopping Haiti for family, delivery address Haiti, display currency USD: independent fields. Resolve market list, defaults, guest browsing (existing buyer-auth only), region migration and currency precedence with founder at P1/0.7; do not add tables now.

## 6. API responsibilities (logical operations; transport selection later)

Prefer bounded authenticated Postgres RPC/read projection with existing Supabase client and invoker/RLS where suitable. Edge orchestration only when needed for private adapter coordination, signed cursors, provider APIs or secret handling. Exact endpoint names, schema, grants, JWT validation and supported versions verified at implementation; no blanket public access or new service key in apps. No SQL or function deployed here.

| Operation | Input / output | Behavior and owning phase |
| --- | --- | --- |
| getHomeContext | session, optional requested market/locale -> Context | Verify server identity/access, market and preferences; read-only. P1/0.7. |
| setShoppingMarket | marketId, expected revision -> Context | Explicit confirmed owner preference only; validate supported market; no address/FX write. P1. |
| getHomeBootstrap | contextRevision -> presentation version, permitted shortcut/channel descriptors, placement summaries and expiry | Lightweight header/placement metadata, independent of feed. Existing CMS client remains presentation source; no unread or private wallet data. P2/4/10–12. |
| listHomeFeed | FeedRequest -> FeedPage | Eligibility-filtered, bounded stable generation, no raw feature fan-out. P5–8/13. |
| searchDiscovery | contextRevision, normalized query, filters, limit, cursor -> FeedPage-like results | Same eligible projection, deterministic search/rank and cursors; query length/rate limits, safe text search. P3/5. |
| searchSuggestions | query, contextRevision -> bounded safe suggestions | Public categories/eligible product suggestions; history private; no contact search or query-log leak. P3. |
| resolveHomeTarget | typed Target, contextRevision -> validated route params or unavailable | Recheck authorization, source eligibility, target identity, expiry and release. No mutation. P4/7/12/17. |
| getPlacements | contextRevision, slots, version -> eligible typed placement list | Resolve active offers/notice/content with authoritative facts. P10–12/16. |
| setSaved / setFollow | Ref, desired state, idempotency key -> result | Explicit feature-specific mutation via authorized source; no universal saved claim for local cache. P7/13. |
| recordDiscoveryEvents | bounded batch, event IDs, context -> acknowledgment | Validate consent/identity and event shape; rate limit, dedupe, no financial authority. P14. |
| get/updateChannelPreferences | owner, ordered stable feature IDs, expected revision | Explicit user customization; validate current releases; conflict response. P15. |
| dismissPlacement | placement + campaign version + scope -> local/server preference as approved | No claim, no financial write; suppress same eligible campaign only. P16. |
| claimOffer | authoritative offer ref, explicit confirmation, stable operation key -> owning feature outcome | Separate mutation, never getPlacements; atomic source checks and existing redemption/ledger. P12/16. |
| getCartSummary | authenticated feature cart sources -> eligible grouped summary | No combined checkout, no price recalc authority; pending business decision. P17. |

Separate endpoints mean a failed banner load cannot hide feed or block Messages. Initial load parallelizes safe independent reads after context; bounded concurrency; explicit per-resource statuses. Search/camera use existing QR identity, not product lookup by arbitrary token. Image search requires authorized provider/metadata/retention and upload contract; no claim existing. Unread counts shared hook, wallet/checkout only accessed inside feature. Validate target at actual destination again (time-of-check/time-of-use).

## 7. Discovery data ownership and index synchronization

Proposed logical stores (not DDL, not approved physical names): private discovery_candidates (unique Ref, source_revision, market/category, approved public projection, search text, source_updated_at, indexed_at, visibility hints/tombstone); optional private discovery_change_queue (Ref, revision, action, dedupe, attempts, retry, processed); bounded generation state or signed continuation; owner preferences/feedback where no existing source fits; versioned placement manifests referencing source offers; market/release policy contract from 0.7. Reuse user_settings, existing source tables and CMS; do not create duplicate user, cart, order, stock, merchant, rate or voucher ledgers. Index stores derived metadata, not private addresses, account entitlements or source payment details. Direct consumer access to internal index/queues denied; public projections only.

Adapter contract (server): feature/kind allowlist; enumerate changed eligible sources by cursor/watermark; batch project minimal validated fields; batch resolve eligibility for effective context; resolve source destination; optional saved/follow/offer references; return structured unavailable reason internal only. Methods read-only except separate explicit mutation delegation. No feature joins across private authorization boundary. Batch bounded, no per-card network N+1. First adapter Goodies only; use bounded live source path as reference oracle for index equivalence.

Change lifecycle: source create/update/publish/unpublish/delete/merchant suspension/feature release/offer expiry -> source revision event or periodic reconciliation -> idempotent upsert/tombstone keyed Ref, ignore older versions; source events never publish unapproved data. Merchant changes fan out via indexed business relation; delete/revoke first suppress; failures retry with bounded backoff/dead-letter and alert; periodic reconciliation detects missing, stale and orphaned candidates. Version monotonicity not assumed from updated_at alone; choose reliable source revision or transactional change sequence in P5. No expensive synchronous cross-feature triggers; decide outbox vs scheduled delta at implementation after measuring existing triggers/jobs. Source financial writes must not fail because recommendation index unavailable. Backfill batches with checkpoints, no full-table scans per request; verify counts and eligibility comparison before enabling adapter. Time-based expiry evaluated on read even if queue delayed. Read-time canonical validation removes revoked/expired/suspended data immediately at next online read/resolve; no guarantee of retracting already-displayed/downloaded public data. Cache expiry and invalidation mitigate stale display. Hard security failure never fall back to stale private data.

Proposed index/query keys: unique(feature,kind,source_id); source revision/watermark; merchant; market/category/channel filters, eligible publication sort, text index appropriate to supported languages. Use EXPLAIN on bounded reads, validate performance and storage; no new extension assumed. Search initially PostgreSQL-supported text/prefix/trigram only if verified, multilingual normalization including Haitian Creole and Chinese; validate query semantics, no SQL string concatenation. External ML/search provider not required for MVP.

## 8. Source adapters and rollout order

| Feature | Candidate public source / identity | Eligibility, price and route |
| --- | --- | --- |
| Goodies | goodies_products.id + business_id, goodies_store_schedules.store_id, public review summaries and real promotions | Approved, available, stock policy, live/eligible business and customer access, restriction rules, market and delivery/pickup context, current hours/scheduling. No member draft leakage. Price from existing source transaction currency contract (no per-product currency column; verify before projection), no assumed zero. Product:ID/store:ID route via GoodiesApp; validate after load, no auto-add. Reviews label store scope. |
| Stayz | stayz_listings_view / listing ID, availability/bookable RPCs, source currency | Published/moderated eligible property, dates/mode/occupancy where provided; from/night/hour with source-confirmed basis or quoteRequired. No confirmed availability without dates. Existing detail destination requires host initial-target adapter. Do not use demo defaults. |
| Konsoliss | Public shipping route/offer projection, stable eligible container/route identifier to be verified | No private customer snapshot/entitlement/parcel; real open route/capacity and cutoff, amount/CBM only source-confirmed. Booking quote revalidated by Konsoliss. |
| Frenzies | eligible tournament ID, existing tournament RPC | Approved genuine eligible event, schedule and access; no demo challenge or private player stats. Server rules for entry. |
| Flyz | verified flight provider listing/offer ID, not literal results | HOLD until live fare/availability provider; Moments separate privacy-authorized media adapter only. |
| Prezo | future live repository preorder ID | HOLD; availability/price/deadline/refund policy source-owned. |
| Gatherz | future approved event/ticket offer ID | HOLD; demo repo prohibited. |
| Glowz | future real provider/service offer ID | HOLD; local seeds not real. |
| Woulib | future eligible ride/delivery offer ID | HOLD; live dispatch/quote/provider rules; never show demo drivers. |
| Arts & Lits | future reviewed artwork/book/event offer ID | HOLD; preview fixtures excluded. |
| Habita | future approved property ID | HOLD; DEV; sale/rent and area/price unit authoritative. |
| Rideza | future verified rental/sale vehicle ID | HOLD; DEV, independent of Woulib. |
| Services | future verified service/job listing ID | HOLD; DEV; role/availability and salary/quote semantics. |
| Bidz | future approved auction ID | HOLD; DEV; server bid/deadline/extension policy only. |
| Globiz | future approved overseas offer ID | HOLD; source price/shipping/market, no invented import totals. |
| Streamz | future licensed content/entitlement ID | HOLD; rights/market/access. |
| Topup | future provider offer ID | HOLD; provider/market/denomination. |
| Dealz | future validated voucher/offer ID | HOLD; existing promotion authorities before own service. |
| Lutz | future approved raffle ID | HOLD; release and jurisdiction/eligibility rules before listing. |
| Sourcing+ | future approved sourcing offer/reference; relationship to Konsoliss to verify | HOLD; no private sourcing requests in public feed. |

No feature release changes here. Goodies first, then Stayz and scoped Konsoliss/Frenzies after their designated acceptance. All 20 feature adapters accounted for; utility More separate. A source-adapter pass requires field mapping, permission tests, stale/deletion tests, exact routes/return, price parity and no preview fixtures.

## 9. Eligibility pipeline and business rules

Order: validate authenticated session and buyer mode -> resolve current effective market/privacy/release context -> candidate kind allowed -> source exists and published/approved -> merchant active and customer allowed -> region/service availability -> restriction/age/rights checks per source -> price and offer truth, actual public media -> remove duplicates -> rank and paginate -> resolve again on tap -> feature revalidates checkout. Unknown permission/release/price claim fail closed. Feature visibility, merchant activation, listing visibility, actual purchase eligibility and personalization are separate. A listing may be discoverable with scheduleRequired or quoteRequired if its source explicitly permits it; never imply immediate delivery or available room/seat. Goodies existing alcohol restrictions stay in force, no new age exemptions. No personal purchases/order history exported to public cards. Do not rank inaccessible sources then leak their presence via counts/reasons. On restricted customer, unavailable feature, unknown market, stale revocation or permission failure return safe unavailable/empty as appropriate, not another customer's results. Security gates never configurable away in CMS.

## 10. Channels, search and ranking

| Surface | Retrieval rule |
| --- | --- |
| For you | Eligible catalog, rule-based relevance, freshness and diversity; contextual/nonpersonalized fallback. |
| Favs | Authorized followed merchant/creator updates and saved items via domain-specific mappings, not automatic user-follow=merchant-follow. Exact Favs semantics still to approve P13. |
| Flash | Source-authorized active offers; valid time window and stock/eligibility; no expired discount. |
| Locals | Chosen market/locality, optionally validated distance; if denied location, market-level browsing; distinguish actual delivery eligibility. |
| New Arrivals | Verified original publication time descending; no update time falsely labeled new. |
| Live | Actual live session with viewing rights/moderation; hold until live service. |
| Categories | Navigation surface to eligible taxonomy/filter queries, not a seventh existing tab. |
| Search | Normalized text, explicit supported filters; use same eligibility and paging; suggestions/history separate. |
| Showcase | Privacy-safe authorized media/creator content only; no private moments or fictitious ads. |
| Featured/Flash teaser/campaign | Valid editorial reference to source listing/offer with runtime revalidation. |

Ranking: deterministic eligible candidate pool -> channel filter -> rank by approved signals (market relevance, genuine freshness, authorized interest signals if enabled, source quality and availability, diversity) -> stable tie-breaker Ref. Sponsored entries labeled and never override eligibility. Cold start contextual/fresh diverse catalog; opt-out ignores stored behavioral signals and invalidates personalized generation, opt-in does not retrospectively collect denied events. No weights fixed now; prior illustrative 30/25/15/10/10/10 not approved. Avoid fabricated reviews/sold counts, repetitive merchant domination and promotion manipulation. Define metrics and diversity caps P14; evaluate relevance, duplication, empty-result rates, long-tail coverage and privacy. Personalization signals cannot override release/availability.

## 11. Stable pagination and concurrency

Proposed pilot page size 20, hard cap 40; validate with real data/device. First page creates opaque short-lived generation of bounded ranked candidate sequence or stable immutable sort/as-of context; exact storage strategy P5. Use server-issued opaque continuation bound to authenticated owner/session, context revision, channel/query/filter, sort/rank version, generation and expiry, with integrity/auth check. No raw client offset, user-supplied rank or unsigned JSON token. For ranked feed choose stable ordered candidate snapshot (bounded window) and position, not recompute changing ranks per page; for deterministic date/search use keyset sort tuple and fixed snapshot watermark. Canonical eligibility checked at every page; deleted items skipped, no refill by unrelated generation. Advance last scanned position even if candidate filtered, bounded scan budget, do not return identical cursor; can return empty page with advancing cursor and coverage reason if more eligible candidates may remain; client bounded retries then explicit retry/refresh. hasMore iff valid continuation; cursor null terminal. Do not claim end-of-catalogue when bounded generation exhausted; next refresh obtains fresh generation. Client dedupes Ref/entryId; duplicate/late responses ignored. If context/privacy/release changes, reject old generation; CURSOR_EXPIRED or CONTEXT_CHANGED -> refresh same channel; no append mixing generations.

Controller state per channel/query key: idle, initialLoading, ready, empty, refreshing, loadingMore, partial, errorWithData, errorEmpty, unavailable; data, nextCursor, generation, contextRevision, freshness, request generation, anchor, error. Keep display on transient same-context refresh failure only if still authorized/not expired; hide invalid items. Refresh cancels/invalidate append; atomic replacement only after first page validated; new context invalidates all old private results immediately. Append single-flight per key; no concurrent duplicate fetch, no state commit after unmount/account change. Retry only retryable errors with jitter/backoff and max attempts; explicit user retry; 401/403 not endlessly retried. Server timestamp vs local clock for expiry/countdowns; no client clock authorization. No infinite automatic refresh from realtime event storm.

## 12. Caching, session lifecycle, browsing restoration

| Data | Scope / policy |
| --- | --- |
| Published safe copy/assets | locale + content version; cache public assets by immutable version; last good safe branding only; missing CMS no commercial fallback. |
| Context/capabilities | session/owner + effective context; short freshness, revalidate on resume/account/release/privacy/market changes; no offline permission grant. |
| Feed/search | owner/session + market/context rev + channel + normalized query/filters + locale/currency + schema/rank version; bounded memory LRU, no private disk cache by default. |
| Public images | asset ID/version; respect cache/expiry; private media scoped session and purged, no universal public proxy of private storage. |
| Saved/follow/cart | source-owned cache/account isolation; never reset on Home refresh; pending writes source-specific. |
| Dismissals | account + campaign ID/version + expiry; no global promoPopupDismissedAt reuse without migration/approved semantics. |
| Navigation snapshots | account/session + context + origin route; in-memory bounded history; no private disk persistence unless separately reviewed. |

Suggested pilot targets (NOT locked SLA): 20 items/page, up to 3 cached inactive channel pages per key with total memory bound, feed stale after ~60s, context/placement ~60s or earliest server validity, cursor TTL ~10min, public presentation refresh ~5min or version invalidation. Tune P8/9; security/offer expiry takes precedence. No offline stale private eligibility/financial claim; on lost session immediately clear private state, pending responses, private image cache and route tokens. Account switch never shows previous user data. Reuse accountCache, refreshScope/createRequestGate, shared unread and Konsoliss foreground pattern; do not reuse global mutable Goodies catalog. No exact location in persisted cache or logs. Keep no long-lived sensitive search history unless consent/owner and deletion path designed.

Refresh: initial context -> independent bootstrap/feed; short pull requests fresh context/active feed and presentation/promos, coalesces overlapping work, keeps last-good authorized content on transient failures; extended pull opens channel center (gesture/UI P9/15) without triggering redundant refresh or erasing carts. On foreground, check validity, source changes and freshness, not unconditionally reset scroll. Realtime limited to authorized lightweight invalidation/version signals or polling; no broad subscriptions to every feature table, no full catalogue reload per mutation. Server invalidation/expiry prioritized. User return restores anchor first, refresh if stale without jumping; explicit return-to-top distinct action. Preserve existing animations, no redesign.

## 13. Navigation state and target resolution

Host-owned HomeSession independent of remount: effective context revision, channel, per-channel scroll anchor {entryId, offsetWithinItem, fallbackIndex}, query text/filters, loaded generation/page state, shortcut progress/settled state, selected focus, pending refresh state, presentation version. Keep layout measurements keyed width/orientation; restore by stable item anchor not absolute Y alone, nearest surviving item if removed. Invalidate context/account before restoration. No persisted private data by default.

Route command: typed Target + opaque origin token (owner/session, origin surface, channel/query/filter key, generation, anchor, optional hub tab/detail) -> resolver validates allowlisted params + eligibility -> existing host route/component -> back/cancel restores correct origin. Host route stack adapter, not mandatory wholesale React Navigation rewrite. Goodies existing initialRoute product/store retained behind typed resolver; clear consumed target, revalidate source at destination. Stayz detail handoff needs designated adapter. No unchecked casts, arbitrary CMS route string, raw deep link or implicit payment on open. QR resolver uses existing validated token; scanner origin Home/Me/Wallet distinct; denial/cancel returns source. Back first closes keyboard/sheet/modal, then inner feature navigation, then host origin; root OS policy tested later. Account switch drops old origin. Me/MessageHub shared dock uses same semantic actions; fix exact notification target+IDs, clear stale friend/conversation params and return tab. Global demo ChallengePlaceholder must not be treated as real notification; production release blocker 0.7/17, no removal now. All NAV and G register items linked to respective packages.

## 14. Pricing, promotions, transactions and financial integrity

Source domain owns actual price, inventory, taxes, fees, delivery, discount/redemption, auction clock, capacity, booking and quote validity. Discovery may project display amount + unit, original price only with source-authorized basis, sale validity, currency and observedAt. Do not infer currency from profile or hardcode fallback FX; Goodies source currency contract must be inspected before adapter, Stayz currency and per-mode rates verified. Exchange_rates candidate for display conversion only if active, correct pair, approved source, expiry valid; convert using canonical rate and rounding policy, show source currency when no approved conversion. Indicate estimated/from/quoteRequired where appropriate; no checkout_rate_locks on browse. Preserve source precision and rounding; no double margin, no assumed zero, no invented sold count. Checkout always revalidates price, options, inventory, tax, shipping, merchant/customer access and offer, with explicit confirmation if changed. Auction timer uses server time and domain extension rules, not Home clock. No separate ledger or duplicate commissions; existing Goodies commission policies remain unchanged. Cart aggregation proposal only, features own checkout, never mix booking/auction/food into one purchase without approved business contract.

Placement fields (logical): placementId, slot ID, contentVersion, target typed Ref/Target, eligible market/locale/channel, startAt/endAt, priority, status, source offerRef if commercial, disclosure, safe mediaRef and localized non-financial copy. No free-text price/discount authority. Slots featured, flash, voucher, banner1–3, notice, popup, sponsored/editorial; omit inactive/no valid target. Effective amount, title of discount, redemption limit and expiry from source; admin can choose eligible placement, cannot change offer economics. Claim explicit operation, source validates identity, eligibility, balance/funding and limits atomically with idempotency; no claim on render/tap navigation alone. Dismissal not claim. Different campaigns have different scopes/versions. Funding, voucher policy, targeting and fallback priority remain open for P12/16. Use server time, not client-side scheduled copy.

## 15. Tiss Admin integration

Reuse current HomePageEditor/manual editor/phone preview, wantiss.home and shared CMS version lifecycle/asset library/staff permissions/audit log. Existing payload string copy/images only; keep compatible presentation schema and add separately versioned structured placement contract (physical storage/atomic publication strategy decided P12/18). Do not put prices or feature release authority in free-text CMS. On publication validate recognized slot/feature/target, safe localization, valid media and time window, role and expected version, source offer/publication existence and allowed destination; transactionally publish manifest/revision or fail without switching consumer pointer. Existing CMS version API may need extension, not replacement. Assets published/validated before manifest becomes visible; orphan draft/published assets handled separately. Consumer loads compatible content+placement versions together or falls back safe branding/no commerce; reject draft/archived or incompatible combination. Rollback to prior valid configuration only, revalidate current eligibility (never resurrect expired offer or revoked feature). Preview clearly draft/noncommercial, never sends real payments or creates public data; use existing safe fixture-only preview where explicitly labeled admin, not consumer production. Readback from actual published endpoint. Translation gaps use safe locale fallback, never block unrelated content solely for missing translation; commercial claims always source. Permission separation edit/publish/financial/release; release control design 0.7, editor detail 18. Existing CMS Goodies financial safeguards preserved. Audit trail actor, revision, action, reason, timestamp; no sensitive logs.

## 16. Security, privacy and operational boundaries

- Authenticated buyer session enforced server-side, not caller userId or UI __DEV__. Existing account mode and restrictions rechecked; claims from editable user_metadata not authorization. Session revoke/sign-out handled; deny unknown/expired. Privileged operations validate current session and owner where necessary.
- Public API grants explicit, RLS enabled for exposed relations; owner policies USING/WITH CHECK for mutations; roles do not equal object permissions. Views security_invoker where supported or protected private schema. Prefer invoker functions; privileged lookup only narrowly scoped in non-exposed schema, explicit caller/ownership checks, fixed search_path, restricted EXECUTE (revoke PUBLIC), safe return projection, no dynamic SQL from client. Never expose service-role keys, private source rows or internal index. Verify platform version/current docs, grants and advisors at implementation.
- For Edge routes validate actual auth and claims per supported API, no trust request body user identity. Rate limit per authenticated actor/operation and abuse controls for query/suggestions/scan/upload/events; limit sizes, timeouts, cursors, allowed filters and media. No arbitrary URL fetch or external redirects from CMS; allowlisted media origin/provider, type/size and authorization. Private storage distinct from public listing assets; revoke access on visibility change, short-lived authorized URLs; never proxy private file as CMS asset. No raw bank/wallet/order/account details in feed.
- All candidate/index sync workers least privilege, internal-only, idempotent and logged; poison events isolated; backfill no production customer transaction. RLS alone cannot prove consumer-eligible product because merchant members read own records; explicit domain gates.
- Privacy: personalization and analytics preferences distinct. Strict necessary operational metrics minimal/redacted; optional behavioral tracking only under approved consent. Event schema {eventId, type impression/view/search/featureOpen/save/notInterested/feedback, Ref or typed target, surface, generation, server receivedAt, bounded client time}; identity derived server-side, dedupe; no full address, raw image, PII or private messages; raw search retention/consent separately approved. Feedback suppresses/re-ranks own feed only, not merchant data; no unauthorized write. Do not reuse missing wantiss_activity as telemetry. Existing migration reconciliation and retention/deletion policy outstanding; opt-out invalidates ranking/cache, stop optional collection; support deletion requests across derived data. User-visible activity is not authoritative transaction analytics.
- Observability: correlation requestId, aggregate latencies/counts, cursor errors, source/index lag, reconciliation drift, unavailable adapter and CMS publication failures; redact customer identity/query/precise location/financial details. Alerts and bounded retry; no silent fallback fake data. Performance budgets proposed P8/19 (e.g. first feed API p95 <=1s under agreed load, no N+1, measured on representative data, not SLA); monitor mobile memory, image bytes, scroll jank. Graceful partial feature failures and safe disable. No full deployment.

## 17. Implementation sequence and dependency locks

Maintain master phase IDs. 0.7 release policy and 0.8 component extraction next; 1 context/market; 2 channel state; 3 search UI and contract may prepare but real cross-feature search waits for 5/6; 4 root shortcut routing/release; 5 candidate/query/security/pagination; 6 Goodies adapter first, others gated; 7 cards; 8 virtualization/media/cache; 9 refresh; 10/11/12 placements/discounts; 13 channel semantics; 14 personalization; 15 customization (extended pull interface in 9 may remain disabled until ready); 16 popup; 17 shared dock/inbox/cart/return; 18 admin completeness (needed contract-specific admin changes developed in corresponding package, not postponed blindly); 19 production audit. Never expose stub as working; later-dependent controls stay gated until contract ready. Keep main only, existing Supabase, Expo 58, Node 22, no real payments, no separate test DB, no demo listings. Tests synthetic/controlled in existing environment only when explicitly authorized; no live destructive operations. Migrations reviewed against live ledger before applying, no drift repair here. Each package records changed files, actual tests, security checks, commit, outstanding and next in README.

## 18. Validation plan (not executed)

| Area | Required acceptance |
| --- | --- |
| Contract | malformed/unknown enums/versions/amounts/IDs/time, duplicate Ref, source unit/locale fallback, no unapproved price/zero/discount. Consumer/admin parity and compatibility tests. |
| Eligibility | approved/denied/private/merchant-own draft/stock zero/deleted/suspended/market restriction/access revoked/expired promotion/release denied; no leakage in totals or errors; eligibility recheck on tap and checkout. |
| Adapter | source vs projection fixture parity and authorization; exact price/currency/unit/rating scope; stale updates/out-of-order/tombstone/reconcile and worker failure; no demo entries. |
| Cursor | append+refresh race, changed filters, expired/replayed/forged/cross-user cursor, empty filtered page, stable ties, page cap, no duplicates/loop, ranking generation expiry. |
| Context | diaspora shopping vs GPS vs address, denied permission, unsupported market, currency unavailable, locale/consent change, logout/login and background resume; no stale account display. |
| Navigation | NAV-01–55 and G-01–24 acceptance; exact target, unavailable/cancel/back, source anchor, inbox IDs, QR origin, device gesture conflicts. |
| CMS | edit/publish role denial, draft not public, invalid target, expired source/asset, concurrent version conflict, rollback, missing translations, financial config unchanged, actual consumer readback. |
| Financial | price changed after feed, discount expiry/stock race, source checkout revalidation, no implicit claims/locks/payments on browsing; explicit idempotency for later claims. |
| Security/privacy | anon/wrong mode/other account, source row/privileged access, admin separation, storage policies, consent off, no PII logs, deletion/invalidation, limits/advisors. |
| Performance | bounded rows/bytes/requests, slow/offline, image cache, partial failures, stress with representative volumes, iOS/Android/Expo 58 regression; no untested readiness claims. |

## 19. Open decisions and completion boundary

Technical architecture selected as baseline, not business policy approvals. Founder/designated package must resolve: supported markets/default region semantics and currency precedence (1/0.7); exact feature release status/admin controls (0.7); commercial eligibility per feature (5/6); Favs vs follow taxonomy (13); ranking weights/telemetry consent and retention (14); funding/claim rules and placement priority (12/16); visual search/live infrastructure and legal rights (3/13); cross-feature cart transaction model (17); image processing/performance budgets (8); activity migration reconciliation (before using timeline). Proposed logical schemas/endpoint names and cache/page TTL limits may be adjusted based on implementation evidence. Do not lock pricing rules that aren't supported by source.

Phase 0.6 deliverable is this architecture specification with contracts and acceptance matrix. Rechecked source/audit inputs and targeted live metadata only. No migrations, implementation, publication, device tests or payments. Only Markdown docs on consumer main. Next: 0.7 feature release controls only after founder instruction. Do not silently implement or certify releases.
