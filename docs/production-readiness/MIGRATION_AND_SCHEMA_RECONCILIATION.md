# Migration and schema reconciliation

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

## Buyer conversation RPC

The Buyer Messages screen calls `wantiss_secure_messages(uuid)`. Its definition was absent from the tracked SQL checked for WP-02. The Browser route test substitutes a read-only function and applies participant policies in disposable PostgreSQL. WP-05 should reconcile the canonical function, its grants, participant checks and migration provenance before certifying production messaging. [Conversation route evidence](WP02_BUYER_NOTIFICATION_ROUTE_VERIFICATION.json)

## Wallet activity RPC

Wallet Recent Activity calls `get_my_wallet_activity(p_filter, p_limit, p_offset)`. The tracked SQL reviewed in both repositories omits its definition. The isolated Browser walk uses a read-only, security-invoker projection over the synthetic checkout ledger with an owner-only row policy. WP-05 must reconcile the canonical projection, row scope and grants. WP-14 owns the Wallet ledger and action review.

## Buyer identity QR

The historical `qr_identity_records` table definition is absent from the tracked SQL checked for WP-02. The local runner uses a minimal test table and the tracked `issue_qr_identity` and `resolve_qr_identity` functions from migrations `20261012195601` and `20261012201314`. The test installs `pgcrypto` in the isolated `extensions` schema. WP-05 should establish the prerequisite table, indexes and grants from the canonical schema. [Wantiss ID evidence](WP02_BUYER_ID_VERIFICATION.json)
