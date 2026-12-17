# Wallet identity and withdrawal review

Consumer `2b080db9989884700389b4b17f36cd04c8e4c1e5` and Tiss Admin `0e71d6cd80a461669b131d2ecb23e9d8f3f0e6a0`. Patch 0013 is limited to `src/features/admin/screens/people/WalletReviews.tsx`. It applies independently of patch 0012. Agent 2 owns intake and integration.

The Admin queue now keeps document and decision callbacks bound to the selected queue and reviewer. Loading and unavailable states suppress review actions. A wrong-scope response fails the read. Switching queues, revoking the review grant or changing accounts invalidates saved forms and late signed document responses. An uncertain decision reloads the queue before another submission. The enhanced withdrawal approval dialog describes the tier. The current policy and the reviewed case determine the member's actual limit.

| Operation | Current authority | Delivery status |
| --- | --- | --- |
| Identity document intake and review | Owner intake and private documents. Candidate staff list/decision and Storage policies require AAL2 and `wallet.kyc.review:manage`. | Verified on a disposable fixture against the existing candidate. Hosted routine/relation pair was absent in Agent 1's receipt. |
| Enhanced withdrawal review | Owner proof of source of funds. Candidate staff approval additionally requires the member's approved identity. | Verified locally with member `…401`, reviewer `…404`, identity case `…461` and withdrawal review `…460`. Decision replay was denied. Hosted routine/relation pair was absent in Agent 1's receipt. |
| Wallet pricing and policy audit | `update_wallet_pricing_policy` requires `wallet.policy.manage:manage`. Local pricing staff `…405` updated the policy independently of the reviewer. | The same member read back 550,000 HTG after approval following a synthetic policy revision, and the audit recorded the pricing actor. Production migration and policy activation were outside this check. |
| Hold, block, closure, replacement and refund | Account controls use the existing scoped restrict grant and active Super Admin checks. Closure/replacement checks belong to the owner-scoped candidate. Refunds preserve the separate financial action and provider path. | Agent 4's lifecycle regression passed on the refreshed source. Review queue rollout and any distinct staff lifecycle permissions remain dependent on approved backend authority. |

The native test reuses Agent 4's Wallet lifecycle schema and Agent 1's socket-only PostgreSQL 17.6 harness. The fixture uses a scoped synthetic grant predicate. The actual candidate routines and Storage table policies execute against one member and the same case IDs. Storage test records contain synthetic object names only. Actual signed URL expiry and hosted effective privileges remain for Agent 4 at the integrated revision. [Agent 1's hosted catalog receipt](../../agent-1/evidence/dec17-hosted-wallet-operation-state.json) · [Agent 4 fixture](../../agent-4/fixtures/wallet-lifecycle.sql)

## Reproduction

With the recorded checkouts in isolation, set `CONSUMER` and `ADMIN` to their absolute paths. Use the PostgreSQL 17.6 binary and `pg` package path from the Agent 4 prerequisites. Run the following from Consumer.

```bash
candidate="$PWD/handover/agent-5/patches/0013-admin-wallet-review-scope.patch"
git -C "$ADMIN" apply --check --whitespace=error "$candidate"
git -C "$ADMIN" apply "$candidate"
TISS_ADMIN_ROOT="$ADMIN" node --test --test-isolation=none \
  handover/agent-5/dec17/wallet-review-queue.test.cjs
WANTISS_CONSUMER_ROOT="$CONSUMER" WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" \
  WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" node --test --test-isolation=none \
  handover/agent-5/dec17/wallet-review-authority.native.test.cjs \
  handover/agent-4/scripts/wallet-lifecycle.native.test.cjs
npm --prefix "$ADMIN" run typecheck
npm --prefix "$ADMIN" run test:auth
```

No migration reservation is required for patch 0013. Agent 1 owns database authority and rollout coordination. [Sanitized execution log](../evidence/wallet-review-scope.log)
