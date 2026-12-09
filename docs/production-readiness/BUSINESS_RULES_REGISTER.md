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

The master programme also names vertical restrictions and policies in work packages 19–32. Their feature-specific source traces, later founder corrections, and original reference evidence are still to be reconciled. An original recording or investor-pitch attachment was not present in the current programme attachment set. The recorded design specs above remain the available written evidence.
