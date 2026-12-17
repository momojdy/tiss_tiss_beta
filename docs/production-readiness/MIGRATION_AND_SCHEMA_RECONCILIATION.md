# Migration and schema reconciliation

The Main dock, inbox tab and thread list now use the account-bound unread contract. Mounted Chromium verified a group badge outside the newest 1,000 preview messages, cleared it after the owner’s saved cursor and excluded the group for an unrelated Buyer. Ten isolated scenarios and 169 focused and protected-source checks passed. [Mounted Main Inbox evidence](../../handover/agent-2/evidence/dec17-main-inbox-unread.json)

Agent 2 reserved Consumer `20261217143801` for the account-bound reader and `20261217143802` for the private cursor event. The new overload preserves the previous no-argument body and grants and can be removed independently. Migrations require the existing inbox tables and the Realtime extension. The shared quick menus now use an account-bound unread reader for personal and group messages and keep the existing customer counters for business threads. Isolated Auth and PostgREST verified scoped counts, owner-only cursor updates, denied reads and additive rollback. Two real Realtime sockets received one private refresh each. Both migrations are staged in Consumer main. [Isolated inbox evidence](../../handover/agent-2/evidence/dec17-inbox-unread-and-realtime.json)

Agent 2 reserved Consumer `20261217134401` for the reviewed money-request quote lock and `20261217134402` for the dependent read-only Finance review. They follow the canonical Wallet rate and CAD/PHP changes. The stale confirmation uses `PT409` because the original serialization code returned HTTP 502 through PostgREST. Actual local Auth and PostgreSQL verified reconfirmation and an existing restricted Wallet. Agent 1’s pre-traffic rollback and older in-flight client cases remain in the handover. Both migrations are staged source with no hosted activation. [Execution evidence](../../handover/agent-2/evidence/dec17-money-request-quote.json) · [Dependency and rollback](../../handover/agent-1/next/money-request/README.md)

Agent 2 reserves Consumer `20261217071220` for Agent 1’s additive Wallet activity pager. It follows `20261216121925`, preserves the old reader and was checked for version collisions in both source trees. PostgreSQL verified owner binding, seven-row ordering, concurrent insertion, filters, denied callers and additive rollback. Only the reviewed migration and local browser/read fixtures were integrated. [Migration](../../supabase/migrations/20261217071220_wp05_wallet_activity_cursor.sql) · [Rollback](../../handover/agent-1/dec17/wallet/wallet-activity-cursor.rollback.sql) · [Isolated SQL evidence](../../handover/agent-2/evidence/dec17-wallet-activity-sql.log)

## December 17 · Gift, Creator and Connections upgrade candidates

| Consumer version | Dependency and verified scope |
| --- | --- |
| `20261217074213` | Follows `20261215093727`. Gift checkout rechecks deadline and recipient eligibility after the delivery-row wait. PostgreSQL verified denial without debit, valid retry and rollback. |
| `20261217074214` | Follows Creator drafts and activity migrations. Work ownership backfill aborts on pre-existing conflicts. PostgreSQL verified conflict abort, legacy contention, owner publish/replay and scoped reactions. |
| `20261217074215` | Follows `20261214112223`. Both Connections readers remove blocked parties before paging. PostgreSQL verified cross-role visibility, request replay and rollback. |

Agent 2 reserved the three versions across both repositories. The checked-in candidates are byte-identical to the independently executed SQL. A complete current schema replay and hosted release review remain separate WP-05 gates. [Test receipt](../../handover/agent-2/evidence/dec17-wp05-upgrades.log)

## Buyer currency preference · isolated verification

Agent 2 reserves Consumer `20261214070000` and the matching Settings Detail caller for the scoped currency save. The version was free in both refreshed source trees. Agent 1 retains historical schema reconciliation and adjacent migration review. The integrated security-invoker routine preserves the existing account policies. Isolated PostgreSQL and PostgREST verified owner writes, signed-out denial, invalid currency rejection, profile policy denial, rollback after settings denial, concurrent saves, and routine removal and reinstallation. For an isolated schema rollback, remove `public.set_my_currency_preference(text)` and return to the paired pre-migration client. Existing preference rows are preserved. Hosted permissions and rollout remain open. [Currency evidence](WP02_BUYER_CURRENCY_ATOMIC_VERIFICATION.json)

## WP-00 read-only baseline · 2026-12-09

The Consumer and Tiss Admin client configuration refers to the same Wantiss Supabase project. The connected project's read-only migration ledger returned 494 versions. The latest ledger version by timestamp is `20261206160838`. Addendum 01 version `20261209060000` is absent from that ledger.

| Source comparison at programme entry | Count |
| --- | ---: |
| Consumer tracked SQL migration paths | 319 |
| Tiss Admin tracked SQL migration paths | 67 |
| Common migration paths | 51 |
| Common paths with identical Git blob hashes | 51 |
| Consumer-only paths | 268 |
| Tiss Admin–only paths | 16 |
| Consumer filenames whose numeric version also appears in the live ledger | 217 |
| Tiss Admin filenames whose numeric version also appears in the live ledger | 43 |

The source baselines are recorded in the [preflight register](DEPENDENCIES_AND_BLOCKERS.md). Numeric version overlap is metadata evidence. WP-05 still needs to reconcile the deployed objects, historical alternate versions, dependency order, and rebuild and upgrade behavior against an isolated target. These counts establish neither the number of pending migrations nor the safety of concatenating and replaying both migration directories. Production migration execution is gated separately.

## Business Space membership test schema

The WP-02 focused run uses the later hardening migration's membership SELECT policy, which matches the tracked [schema capture](../../supabase/functions/goodies-tests/fixtures/goodies-core.sql). The fixture applies the tracked account-mode, workspace creation and projection definitions on a fresh local database, alongside the minimal profile and Auth prerequisites. [Run manifest](WP02_BUSINESS_SPACE_BACKEND_VERIFICATION.json)

The initial compatibility replay stopped at the historical single-dollar quote delimiters on `handle_new_user`. With that superseded function omitted, combining the old owner-management policy with the later hardening policies produced PostgreSQL `42P17` policy recursion on `businesses`. The successful scoped run uses the later read policies and the compatibility migration's table and creation-function definitions. The broad migration chain and current hosted schema still require separate reconciliation under WP-05.

Business registration has a separate legacy Documents panel that calls `feature_requirements_status(p_business, p_feature)` with `_business`. The tracked migrations and fixture SQL checked for WP-02 did not provide its definition. Reconcile the deployed contract, membership scope and migration provenance in WP-05. The canonical business application and three verified documents were read successfully in the paired isolated test. [Registration evidence](WP02_BUSINESS_REGISTRATION_VERIFICATION.json)

The shared listing wizard calls `create_draft`, `set_draft_stock` and `publish_listing` on its legacy save path. The tracked migrations and captured SQL checked for WP-02 lacked definitions for those RPCs. WP-05 must reconcile their owner checks, idempotency and feature publication gates. The Stayz property draft path uses its separate RPCs. [Listing wizard trace](screens/WTX-APP-MODE-V-3daefcbc0d32.md#listing-wizard)

The legacy Promotions composer reads and inserts into `public.promotions` and calls `set_promotion_status` for Pause and Resume. The isolated reconstruction returned a real 404 on the legacy read, and the tracked migrations reviewed for this check supplied no definition for the relation or RPC. The draft and cancellation work through the existing UI. Reconcile the submission, review and status contracts in WP-05 and WP-08. The Goodies view uses its verified read-only projection. [Promotions evidence](WP02_BUSINESS_PROMOTIONS_VERIFICATION.json)

## WP-05 · Membership policy upgrade checkpoint

`20261210173000_retire_superseded_business_members_policy.sql` removes the historical `business_members_owner_manage` policy when the later authenticated read policy is present and authenticated membership writes are already disallowed. The migration uses the tracked hardening model and the verification exercises the existing staff approval function.

The disposable PostgreSQL 17.6 run installed the original policy excerpt over the tracked hardening baseline. The actual application projection returned `42P17`. A transactional application followed by `ROLLBACK` restored the failure. A committed application corrected it, and a second application succeeded. Real GoTrue and PostgREST verified the owned projection, foreign and empty reads, denied member insert and anonymous access, plus the existing first-workspace approval. All eight scenarios passed on 2026-12-10. Report SHA-256 `a25c622a48b44c12b5e9279dace1055baeec1b67b0eba5658b750ae96f90f40f` at `/workspace/.tiss-cloud/resumption-membership-upgrade.json`.

Run `node scripts/test-goodies-local-api.cjs --business-space-only --native-bin <postgres-bin> --report <report-file>` using the existing local tools. This is a targeted isolated upgrade from tracked excerpts. Full historical replay and the wider object comparison remain open pending the original reconstruction artifacts. Acceptance of a reconstructed baseline would require founder approval if historical recovery fails.

## Buyer conversation RPC

The Buyer Messages screen calls `wantiss_secure_messages(uuid)`. Its definition was absent from the tracked SQL checked for WP-02. The Browser route test substitutes a read-only function and applies participant policies in disposable PostgreSQL. WP-05 should reconcile the canonical function, its grants, participant checks and migration provenance before certifying production messaging. [Conversation route evidence](WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)

## Wallet activity RPC

Wallet Recent Activity calls `get_my_wallet_activity(p_filter, p_limit, p_offset)`. The tracked SQL reviewed in both repositories omits its definition. The isolated Browser walk uses a read-only, security-invoker projection over the synthetic checkout ledger with an owner-only row policy. WP-05 must reconcile the canonical projection, row scope and grants. WP-14 owns the Wallet ledger and action review.

## Buyer identity QR

The historical `qr_identity_records` table definition is absent from the tracked SQL checked for WP-02. The local runner uses a minimal test table and the tracked `issue_qr_identity` and `resolve_qr_identity` functions from migrations `20261012195601` and `20261012201314`. The test installs `pgcrypto` in the isolated `extensions` schema. WP-05 should establish the prerequisite table, indexes and grants from the canonical schema. [Wantiss ID evidence](WP02_BUYER_ID_VERIFICATION.json)

The Wallet Settings return check uses the tracked `issue_wallet_receive_qr` function over a scoped local wallet-read policy. It verified the receiver’s QR and denied issuance to another authenticated account. Buyer identity rotation continued to reject the previous token. The tracked receipt logic was used against the documented fixture prerequisites. [Wallet QR evidence](WP02_WALLET_RECEIVING_QR_VERIFICATION.json)

The Vendor QR browser route uses the same disposable QR table fixture and tracked issuer and resolver as Buyer and Wallet. The issuer tests workspace membership. The client and resolver apply the publication and restriction checks. WP-05 must reconcile the historical QR table and review issuer eligibility for unpublished and restricted workspaces. [Vendor QR evidence](WP02_VENDOR_QR_VERIFICATION.json)
