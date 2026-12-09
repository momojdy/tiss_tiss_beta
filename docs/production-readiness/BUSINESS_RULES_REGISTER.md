# Business rules register

## WP-01 initial rule trace

The first trace indexes rules that constrain the census and subsequent testing. Each rule still needs a source-to-action check in the matching work package.

| Rule | Established scope | Source and next verification |
| --- | --- | --- |
| WTX-RULE-ENTRY | Feature compatibility entries preserve the approved original destinations. Navigation, purchase eligibility, merchant activation and public discovery remain different permissions. | [Registry implementation](../../src/lib/featureEntryRegistry.ts), [founder correction](../homepage/PHASE_4_24_ORIGINAL_FEATURE_HOMES.md). WP-11 checks ordinary feature returns and gated entries. |
| WTX-RULE-MARKET | Shopping country is separate from physical location, account identity and delivery address. Existing selection, consent and save precedence apply to the chooser. | [Consumer README market and Home phase checkpoints](../../README.md). WP-11 verifies the five selectable markets and account changes. |
| WTX-RULE-GOODIES | The prior PH pilot is closed. Independent approved Goodies entry and restricted sources follow their existing gates. | [Phase 6.1 closure](../../README.md#phase-61--restricted-goodies-pilot-closed-2026-12-06). WP-19 verifies relevant read and ownership paths in isolation. |
| WTX-RULE-CART | CART-01 through CART-10 constrain the design preview, including exact SKU/variant identity, independent selected quantities, comparison sources and cart-origin return stacks. | [Approved cart checkpoint](../../README.md), [Marketplace design source](../homepage/TAOBAO_PRODUCT_SECTIONS_20261207.md). WP-16/17 trace the local preview and each authorized operational dependency independently. |
| WTX-RULE-GROUP | For the Marketplace discounted group-buy design, sufficient Wantiss Wallet funds are required. This design is distinct from Goodies shared billing. | [Wallet-only group-buy preview](../homepage/WALLET_ONLY_GROUP_BUY_PREVIEW_20261207.md). WP-17 verifies release gates and leaves commercial settlement decisions open. |
| WTX-RULE-WISH | Wishlist visibility, gifting consent, payer and recipient identity, address privacy and recognition each have their own rules. | [Wishlist contract](../homepage/WISHLISTS_README.md). WP-18 checks permission, eligible gift scope and recognition behavior. |
| WTX-RULE-PRESENTATION | Feature palettes affect presentation. Preserve known unread origins, the existing mixed-origin policy, feature Quick Menu behavior and role boundaries. | [Addendum 01 design lock](DESIGN_SYSTEM_LOCK.md), [CMS coverage](CMS_SURFACE_REGISTRY.md). WP-09/13 reconciles the failed baseline checks. |
| WTX-RULE-STICKER | Tiss Admin owns authorized publication. Old messages retain published assets and the native keyboard remains available. | [Staged backend guard](../stickers/sticker_guard.sql). WP-13 verifies staff-to-consumer readback and native composer behavior. |
| WTX-RULE-STAYZ | Stayz property and stay workflows are independent of Habita listing workflows. | Founder master prompt sections 03 and WP-20/29, [Stayz source entry](../../src/screens/Stayz/stayzRootNavigator.tsx). |
| WTX-RULE-SERVICE | Services uses its scoped Messages tab and the main shared inbox through the universal Quick Menu. | Founder master prompt section 03, [Services original homepage correction](../homepage/PHASE_4_24_ORIGINAL_FEATURE_HOMES.md). WP-30 checks actual scoped and shared navigation. |
| WTX-RULE-VENDOR | The same authorized source record is shared across Consumer, Business Space and Admin as applicable. Content editing cannot substitute for operational records or grants. | Founder master prompt sections 04 and 07. WP-04/08 maps ownership, data readers and authoring commands. |
| WTX-RULE-BP-ONBOARDING | Free B&P 2P signup opens Business Space. An account without workspace access can submit documents and track its application. Staff approval creates its first workspace. Paid placements and ads follow their own commercial rules. | [WTX-DEC-0007](BUSINESS_DECISIONS_LOG.md) · [First-workspace browser and backend checks](WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json) |

## Requirements for the Business Space census

| Rule | Source and verification boundary |
| --- | --- |
| WTX-RULE-ACCOUNT-MODE | The signed-in account must have the requested Buyer or B&P 2P mode. Approved courier dispatch has its own roster check. Business Space reads the user's memberships before rendering an owned workspace. The authorised no-membership setup is a separate path. Trace the denied, membership-error, retry and workspace states in WP-02. Verify server-side scope and any creation in isolated tests. [Account modes migration](../../supabase/migrations/20261010104513_separate_account_modes.sql) · [Main dispatch](../../App.tsx) · [Business Space gate](../../src/screens/businessSpace/BusinessSpaceScreen.tsx) |
| WTX-RULE-ENTRY-PRECEDENCE | The original-home correction supersedes earlier development-only or restricted-shell entry text in the affected feature READMEs. Preserve each feature's existing operational restrictions while auditing its reachable original home. [Original-home correction](../homepage/PHASE_4_24_ORIGINAL_FEATURE_HOMES.md) |

## Feature requirements and policy follow-ups

| Package | Source baseline | Requirement to resolve in the owning package |
| --- | --- | --- |
| WP-19 Goodies | [Goodies specification](../../src/features/Goodies/README.md) | Trace each enabled ordering, scheduling, settlement and role path under its current source gate. Keep the closed pilot closed. |
| WP-20 Stayz | [Stayz route and booking entry](../../src/screens/Stayz/stayzRootNavigator.tsx) | Trace cancellation and host payout to an approved rule before enabling either. |
| WP-21 Glowz | [Module guide](../../src/docs/Glowz/README.md) | The guide lists the production backend as outstanding. Verify provider and schedule ownership and rule sources before accepting booking or rescheduling. |
| WP-22 Gatherz | [Ticket policy implementation](../../src/lib/gatherz/rules.ts) | Trace transfer, admission and refunds to approved policy. Existing application rules are source evidence and need confirmation before release. |
| WP-23 Prezo | [Integration guide](../../PREZO_INTEGRATION.md) | Read campaign and fallback outcomes through the repository contract. Verify current wiring and approved payment, fallback and refund terms. |
| WP-24 Woulib | [Mounted workflow](../../src/features/woulib/WoulibFlow.tsx) | Find approved fare, dispatch and cancellation rules before enabling real operations. |
| WP-25 Flyz | [Passenger and payment interface](../../src/screens/Flyz/FlyzPaymentScreen.tsx) | Verify authorized inventory and fares, payment/refund policy and protection of passenger data before acceptance. |
| WP-26 Frenzies | [Streak Shield checkout](../../src/screens/Frenzies/FrenziesStreakShieldCheckoutScreen.tsx) | Verify approved reward eligibility, pricing and purchase rules before accepting financial behavior. |
| WP-27 Konsoliss | [Decision and measurement register](../../src/screens/Konsoliss/README.md) | Preserve the distinction among reserved, assigned and measured volume. The exact warehouse overage band is marked open. |
| WP-28 Arts & Lits | [Design and release scope](../../src/screens/ArtsLits/README.md) | Verify approved rights, royalties, entitlements and fulfillment before accepting the corresponding purchase paths. |
| WP-29 Habita | [Founder decisions and historical pitch](../../src/screens/Habita/README.md#founder-decisions) | Confirm the four-listing subscription overlap before billing. Apply the current geographic and design rules at census time. |
| WP-30 Services | [Agreed scope and pending decisions](../../src/screens/Services/README.md#decisions-pending) | Fee, cancellation, payout and verification rules remain decision-gated as documented. |
| WP-31 Rideza | [Agreed rules and open checklist](../../src/screens/Rideza/README.md) | Distinguish vehicle models from fleet availability. Resolve applicable deposit, insurance, refund and fee policies before transactions. |
| WP-32 Bidz | [Implementation and entry correction](../../src/screens/Bidz/README.md) | The sample clock is local. Bidding eligibility, funding, closing and settlement require an approved authoritative policy. |

The current workspace attachment contains the master prompt. The original recordings, design HTML and investor pitch were unavailable in the attached and shared workspace files. Use the linked written checkpoints for the census and obtain a missing original only when it blocks a specific acceptance check. Feature packages still own their full source-to-action verification and decision resolution.
