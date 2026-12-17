# Wallet Finance exception read model

The existing Finance viewer permission authorizes this read-only view of three exception types from the money-request quote-lock batch.

- `uncredited_refund` shows the confirmed provider amount and remaining refundable minor units in the captured currency.
- `credited_refund_review` shows the provider-refunded amount for an already credited request. No Wallet reversal is authorized by this result.
- `unattached_checkout` identifies the earlier quote-lock batch's reconciliation requirement for a still-pending reservation approaching the provider idempotency retention boundary. The result does not release or recreate the reservation.

The result excludes payer and recipient IDs, Stripe session and intent values, raw metadata and contact information. It uses the existing staff permission, confirmation, revocation and expiry checks. The read model paginates on stable payment IDs. A missing, expired or revoked Finance grant fails closed on the next call. Resolved refunds and recent ordinary Checkout attempts stay outside the exception result.

Apply [unversioned SQL](money-request-review.unversioned.sql) after the [money-request candidate](../money-request/README.md) and the existing `wantiss_has_permission` contract. Agent 2 reserves the version. Agent 5 retains Finance UI wiring. [Rollback](money-request-review.rollback.sql) removes only the read RPC. Confirmed amounts and accounting state remain in the private ledger tables.

Run `WANTISS_CONSUMER_ROOT="$PWD" WANTISS_NATIVE_PG_BIN=/path/to/postgresql-17.6/bin WANTISS_PG_CLIENT=/path/to/node_modules/pg node --test handover/agent-1/next/wallet/test-money-request-review.cjs`. It loads the tracked staff authorization routine and uses entirely synthetic payment and staff records. It verifies scoped read access, unconfirmed and unrelated staff denial, paging, immediate grant revocation, provider data exclusion, select-only behavior and rollback. [Execution receipt](../../evidence/next-wallet-review.log)

The founder still needs to approve the accounting treatment and authority for a refund after a recipient credit. Business rules for withdrawing, creating a replacement card attempt, debt, disputes and reversal remain with their established workflows and separate release approvals.
