# Restricted General catalogue pilot

The catalogue pilot uses the existing General draft, moderation, publication, private storage and saved cart contracts. General remains a self-service Business Space feature. Supplier importer approval, allowances, budgets and worker controls are separate.

## Catalogue scope

The shared migration `20261217161745_wantiss_general_restricted_catalogue_pilot.sql` adds private, expiring grants keyed by business, market, account and capability. Operations assigns `publish` to a confirmed merchant and `browse` to confirmed buyers. The merchant must also have current General owner or administrator access in an unrestricted business. General product moderation and publication can proceed before the business receives a verified badge. Global catalogue visibility remains gated. A pilot publication stays scoped after later global catalogue activation, withdrawal, and republication. For a business enrolled in this pilot, keep its grant history when expiring or revoking access.

Migration `20261217174120` lets operations opt a named publication grant into direct merchant publication. The founder's selected General store has this setting for the Philippines pilot. Its owner can publish complete listings without a Tiss Admin review. The publication remains pilot-only on every buyer surface. Existing grants require an explicit opt-in to use this path.

Buyers can browse the actual General feed and open the merchant's General storefront from a listing. Both use the same server-side visibility rules as the product photos and cart. Checkout and quotes use the public catalogue predicate, which excludes pilot products. The cart stores pilot products with checkout disabled for those lines. The protected Home host integration has no changes.

Photos use the existing private storage bucket and the authenticated `wantiss-general-media` Edge Function. A merchant must save the target market and rights confirmation before pilot uploads. The backend validates a complete ordered set of ready images against the current draft revision. The same order reaches the moderation queue and published views. Removing a photo removes it from the listing and keeps the private object and upload accounting for retention and reconciliation. Authorized clients receive signed links with a five-minute lifetime.

## Activation and manual acceptance

1. Confirm the merchant and buyer accounts and the listed market. Review current memberships, business restrictions and General activation. Confirm that the workspace's existing owner and admin membership is appropriate for private draft access.
2. Use ordinary General activation in Business Space. Grant the named merchant and buyers access to that business and market with an expiry and a reason. Preserve the distinction between catalogue grants and the existing supplier importer business allowlist. Verify the global catalogue, imports, checkout, billing and settlement switches are still off.
3. Create the founder-authorized draft. Set retail currency, prices, variants, stock, category and fulfillment. Save the rights confirmation, upload the authorized originals through the JPEG pipeline, and confirm image order and persistence after reopening. The opted-in merchant publishes directly. Review-only grants use the existing staff queue and `importer.moderation.review` permission. Record the exact business, market, draft and product IDs in the private pilot record.
4. Use a named buyer and a separate unapproved account to verify catalogue and storefront discovery, product detail, private images, cart saving, and payment denial. Test revision and republication, and then withdrawal. Keep a listing only with founder approval. Revoke grants by setting `revoked_at` and verify their disappearance from catalogue, storefront and cart. Record the result without publishing account identifiers in Git.

## Supplier import readiness

The existing Taobao adapter requests one item with a USD 0.010 ceiling. The existing 1688 adapter requests one item with a USD 0.010 ceiling plus USD 0.015 for its conditional fallback. The combined configured ceiling for one product per platform is USD 0.035. The nominal two primary requests total at most USD 0.020 under those actor limits. These numbers are source configuration, and actual pricing, build behavior, remaining credits and the founder's reserve require confirmation from the authorized Apify account. The shared database has no provider budget rows and its operation cap is zero. The worker and short-link Edge Function are outside the manual pilot deployment. No provider credits were consumed.

The static adapter review found that Taobao's selected fields include description images, but no description-text field. The snapshot and draft mapping do not currently preserve a separate translated description, verified supplier or store identity, or dimensions. The 1688 primary request disables the supplier profile. Verify those gaps against actual results before expanding the contract.

Before live tests, verify all three pinned builds and the actor pricing model, monthly and per-attempt limits, remaining allowance and reserved balance. Obtain explicit approval for the ceiling and the two source URLs. Verify actual cost and provider results in the job, attempt, snapshot and reconciliation records. Compare source and merchant records for description, translations, photos and variants, wholesale tiers, MOQ, SKU prices and inventory, specifications and supplier identity, shipping weight and dimensions, and extraction time. Report missing or uncertain supplier fields. Review rights before uploading selected photos. If descriptions are image-only, retain the source with a missing-text warning until authorized OCR or manual transcription can be checked. Verify that a refresh cannot overwrite merchant edits. Confirm supported shop discovery, pagination, pricing and caps before authorizing batch work.

## Private Merchant Manager

See [Merchant Manager connection and Apify draft workflow](MERCHANT_MANAGER.md) for the deployed MCP URL, private ChatGPT setup and verification.

## Verification

The new rollback test is `supabase/operations/verify_general_restricted_catalogue_pilot.sql`. It passed in isolated PostgreSQL and as a rollback transaction on the shared Supabase project, using the General migrations and synthetic identities, including cross-business denial, separate moderation rejection and approval, media admission and ordering, publication, scoped buyer and storefront reads, cart saving, checkout denial, expiry and revocation, republication and withdrawal. Storage entries in this test are synthetic object metadata. The shared database readback after migration found 38 private RLS tables, zero direct client table grants, zero anonymous General or importer RPC grants, zero catalogue grants, drafts, products, orders, provider budgets and Wallet importer purchases. All operational switches were off. After the rollback, shared readback found zero fixture identities, stored pilot images, carts, checkout parents or orders. The media endpoint returned HTTP 204 for CORS preflight and HTTP 401 for an unauthenticated POST.

A shared rollback check confirmed direct publication for the opted-in merchant, its buyer-scoped storefront projection and confirmed withdrawal. The first retained listing, hosted binary upload and persistence, authorized signed media access, native device or Expo Go checks, and actual supplier fields and costs remain unverified.

The consumer General contracts passed all 23 cases, scoped and full TypeScript and configured lint passed, and isolated Deno checked the worker and three General Edge functions. All three JPEG tests passed. A consumer Expo web export passed. The protected Home suite reports two existing Membership failures on the current main baseline. One checks the exact Membership source digest and the other rejects the managed-copy import in its renderer. The approved Home host and guard files are unchanged. The other 22 Home and feature suites passed.

## Existing business records

Use the exact approved business ID when enrolling a merchant. Workspace names may repeat in older records. Migration `20261217165536` enforces the existing five-workspace limit and rejects duplicate names on new self-service creation. Existing records require individual review before closure or deletion. Staff approval of the first workspace and General catalogue publication remain separate.

### Duplicate test stores

The cleanup retained the selected General pilot workspace and the separate Goodies workspace with a paid order. It archived 33 unused duplicate store records across two accounts after a dependency scan. An archived store is marked restricted and has its former ownership recorded in the admin audit log under `duplicate_store_archived`. The business record remains in the database. To restore a record, review the audit snapshot and linked records, confirm the intended owner and available ownership capacity, and restore the saved membership and prior verification state in one audited transaction. Business Space reads active memberships, so archived records are absent from the owner’s workspace switcher.
