# Admin money-request exception review

Consumer `9072074121c0444d1c8c43bd49b172cc6baf7642`. Tiss Admin `f52b6497dbba84fd8053119a6e024698e599785b`. Patch 0020 reserves only the Refunds entry in `src/features/admin/screens/finance/FinanceScreen.tsx` and the new `MoneyRequestReviews.tsx`. Agent 2 owns application integration.

The existing Refunds area shows a scoped read-only list from `wantiss_admin_money_request_reviews(p_after,p_limit)`. The UI and server use `finance.view:view`. Displayed data consists of the exception state, exact payment and request references, and the authorized minor-unit amounts. An unattached Checkout row has no captured or refunded amounts. Paging uses the last payment UUID. A failed continuation can retry without clearing confirmed rows. Missing RPC, denied, loading, failed and confirmed empty reads have separate states. A staff account change aborts the old read.

| Exception | Existing contract and fixture |
| --- | --- |
| Uncredited refund | Synthetic payment `…011`, request `…111`. Show capture and remaining refundable amount. |
| Refund after credit | Synthetic payment `…012`, request `…112`. Show the amount refunded after credit. Accounting recovery still requires founder approval. |
| Unattached Checkout | Synthetic payment `…014`, request `…114`. Show the known references and case state. The reservation and provider follow-up remain with the canonical backend. |

Integration order is Agent 1's quote-lock batch, the exception read-model migration, then the exact-revision combined UI and permission replay. The UI patch handles a missing RPC while the server dependency is pending. No provider, refund, reversal, assignment or reconciliation mutation is introduced. Agent 1 retains the SQL and rollback. [Quote-lock dependency](../../agent-1/next/money-request/README.md) · [Read contract and rollback](../../agent-1/next/wallet/README.md)

## Replay

Use isolated pinned checkouts with Admin dependencies installed. Run from Consumer with `ADMIN` set to the Admin checkout.

```bash
candidate="$PWD/handover/agent-5/patches/0020-admin-money-request-exception-review.patch"
git -C "$ADMIN" apply --check --whitespace=error "$candidate"
git -C "$ADMIN" apply "$candidate"
TISS_ADMIN_ROOT="$ADMIN" node --test --test-isolation=none \
  handover/agent-5/dec17/money-request-reviews.test.cjs \
  handover/agent-5/dec17/finance-queue.test.cjs \
  handover/agent-5/scripts/admin-generic-finance.test.cjs
npm --prefix "$ADMIN" run typecheck
WANTISS_CONSUMER_ROOT="$PWD" WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" \
  WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" node --test --test-isolation=none \
  handover/agent-1/next/wallet/test-money-request-review.cjs
```

`A5-FINANCE-EXCEPTIONS-01` verifies the scoped mount point, role gating, states, exact fixture IDs and amounts, stable pagination, failure recovery and account switches. Agent 1's socket-only PostgreSQL run verified matching rows, actual staff permissions, provider-data exclusion and rollback. Admin mount and end-to-end acceptance at the integration revision remain open. [Execution log](../evidence/money-request-exceptions.log)

Agent 2 integrated the read-only Finance view at Admin `11899397750c6f3fa5348b8569856d30b2c0edaa`. Consumer `fd46eb1432246087a05e9a28b17a4efa6c36cc45` contains the paired versioned quote-lock and Finance review migrations. Hosted Admin validation and isolated quote tests passed. Hosted activation and provider refund execution still need separate approval and verification. [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50067730507) · [Agent 2 quote evidence](../../agent-2/evidence/dec17-money-request-quote.json)
