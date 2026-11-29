# Services — V6 native development preview

## Status and design authority
Source: founder-supplied Wantiss_Services_Home_v6.html (29 November 2026). Work directly on main, never create feature branches. Preserve V6 design and section order except explicitly approved changes. This is development-only like Bidz/Habita; do not release or accept live transactions until production acceptance.

Approved changes:
- Replace verification text with distinct tappable icon-only badges: identity, credentials, license, employer and business. Explain each type, disclose illustrative checks in preview, and never imply a real check or guarantee.
- Search and filter box corners 12 dp (implementation choice for review), height 46 dp. Card borders 0.5 dp.
- Header location pin + area + chevron; manual choice and explicit device-location permission. Initial Pétion-Ville is a sample, not actual GPS. Never invent location on error.
- Reuse shared 49×42 floating three-dot Quick Menu with 5/7/10 dots, shared actions, unread counts and feature theme. Home, Requests, Jobs, Messages and Hub bottom tabs. Bottom-tab Messages must be Services-scoped, while shared quick-menu Messages opens global inbox.

## Integration audit
Host Home already had a Services tile but no callback or feature route. App.tsx and mainHomeScreen.tsx add only routing and return navigation. ServicesHomeScreen is native React Native (no WebView), with existing Expo dependencies, transcribed V6 SVG category art, reduced-resolution V6 portrait/cover crops and existing Services hero asset URL. Current font is platform native, not V6 Plus Jakarta Sans. Full-resolution local assets, exact font, native device testing and screenshot comparison remain open. Do not claim pixel-perfect until measured. Static fixtures and local state only; no live submissions, payments, applications, offers, messages or verification.

## Established product rules
Services is a marketplace for professional hiring, listed services and packages, requests and competing quotations (not auctions), customization, micro-jobs and Job Board (full-time, part-time, freelance and contract). Shared Wantiss account, Business Space, Wallet, Help Pay, inbox and Tiss Admin; no parallel financial ledger. Beauty remains in Glowz. Users can discover providers, review portfolios, compare packages/rates, request quotes, negotiate scope, pay for family in Haiti, track milestones and leave bilateral reviews. Jobs support company/employer profiles, vacancies, saved jobs, alerts, résumés, applications, statuses and company reviews. Employer and provider permissions are distinct; business identity may be shared. Diaspora payer may differ from beneficiary. No automatic platform fee on employment salaries.

Historical financial plan: 12% freelance commission, 2.7% modeled processing cost, $500/month modeled operating cost, $50 average project, 200–400 projects/month. Historical 13% appointment commission, $10/month tools and $5 ads are not finalized Services pricing. Fee payer, taxes, minimums, payout and refunds require founder approval and current payment-provider agreements. Never hardcode historical estimates as binding charges.

## Production-readiness checklist
- [ ] Compare native against V6 at 320/355/375/390/430 dp, light/dark, iOS/Android. Install exact Plus Jakarta Sans weights and original full-resolution images, measure spacing, cards, rails, icons, gradients, safe areas, bottom dock, and scroll. Capture corresponding screenshots and quantify deviations outside approved changes before visual acceptance.
- [ ] Complete full V6 interaction parity: independent section loading/empty/error/offline/retry, search by kind, salary/price/radius ranges, work mode, availability, rating, exact verification filter, provider approval and role visibility, request/offer forms, job applications, CV upload, persistent saved items, activity and CMS preview. Current UI sheets are scaffolding.
- [ ] Audit Supabase schema/RLS, existing auth, business membership and vendor permissions before migrations. Model providers, categories, packages, qualifications, locations, requests, offers, contracts, milestones, jobs, employers, applications, reviews, messages and disputes. Enforce ownership and role constraints server-side.
- [ ] Provider identity and professional license verification, jurisdiction, expiry/revocation, business/employer approval, secure document handling, moderation, appeals, audit logs. Badge state must come only from approved current server records.
- [ ] Marketplace lifecycle: draft/publish/close, quote versioning, accept offers under request rules, scope and scheduling, milestone delivery, change orders, acceptance/revisions, cancellation, bilateral reviews and dispute resolution. Idempotency, concurrent accept protection and audit.
- [ ] Finance: shared Wallet/payment rails, transparent breakdown, authorized payment holds, payout/KYC, Help Pay payer/beneficiary consent, refund/reversal/partial refunds, dispute handling, reconciliation, currency and rounding. Do not advertise escrow until supported legally and contractually. No release on disputed milestones before resolution.
- [ ] Job board: employer authorization, vacancy moderation, salary transparency, candidate privacy, secure résumé upload/download, application lifecycle, interviews, alerts and anti-spam. No live candidate data in fixtures.
- [ ] Micro-jobs: approved provider eligibility, instructions, proof, review, payment and abuse prevention. Correct access control for requests and micro-jobs.
- [ ] Real Services-scoped messaging and authorization, unread counts, push/deep links, shared menu return navigation; persist favorites and location per account. Respect remote work independent of geography. Radius and country support.
- [ ] Tiss Admin CMS for localized copy, categories, assets, section visibility/order, editorial promotions and preview; transactional trust/finance must not be editable via CMS. Admin verification, moderation, disputes, jobs and support.
- [ ] Localization in supported Wantiss languages, currency presentation, accessibility and reduced motion; proper touch targets and badge labels. Unit, integration, RLS, concurrency, finance, security, accessibility and real device tests. Keep development gate until acceptance.

## Acceptance
Native homepage-first preview, not a production launch. No device screenshot/build/pixel-diff results available in current connector environment. Full-resolution images, fonts, exact V6 geometry and full workflow parity are unresolved. No backend modifications in this integration.
