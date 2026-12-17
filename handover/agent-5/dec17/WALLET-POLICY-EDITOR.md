# Consumer Wallet pricing editor

Consumer `57ddf9bf263c6c94bc6bf421e395d7ee56585d3e`. Tiss Admin patch base `bf06c79be4dd4ca71e12a12bf14d002a723cdb67`. Patch 0015 changes `src/features/admin/screens/finance/WalletPolicyEditor.tsx` inside Agent 5's Finance scope. Agent 2 controls integration.

Finance shows a confirmed policy to signed-in staff. Opening an edit and submitting it both check the current staff owner, policy revision and `wallet.policy.manage:manage`. The existing server RPC enforces the permission, compares the revision and writes the audit record. A pending save locks duplicate submissions. A version conflict or unconfirmed response invalidates the old form and reloads the policy. A read failure shows retry. Successful responses must contain the complete next revision before the UI reports success.

The candidate preserves the existing fee units, limits and actor checks and uses the tracked pricing policy RPC. Editing Wallet presentation copy remains a separate Account Content Studio activity. The candidate needs no migration, provider call or production policy change. [Wallet pricing policy migration](../../../supabase/migrations/20261217033353_wallet_pricing_policy.sql)

`A5-WALLET-POLICY-01` includes signed-in reads, grant revocation, staff account changes, wrong/stale revisions, malformed replies, uncertain saves and duplicate taps. Agent 1's original native fixture verifies one audited revision under concurrent saves and rejects a denied role. Agent 4 can replay the mounted Staff/Consumer read at the integration revision and join the protected policy version to the applicable Consumer quote. [Agent 1 native fixture](../../agent-1/dec17/wallet/wallet-contracts.native.test.cjs)

## Replay

Use isolated copies and install the Admin locked dependencies. Run from Consumer with `ADMIN` set to the pinned Admin checkout.

```bash
candidate="$PWD/handover/agent-5/patches/0015-admin-wallet-policy-editor-scope.patch"
git -C "$ADMIN" apply --check --whitespace=error "$candidate"
git -C "$ADMIN" apply "$candidate"
TISS_ADMIN_ROOT="$ADMIN" node --test --test-isolation=none \
  handover/agent-5/dec17/wallet-policy-editor.test.cjs \
  handover/agent-5/dec17/wallet-review-queue.test.cjs \
  handover/agent-5/dec17/finance-queue.test.cjs \
  handover/agent-5/scripts/admin-generic-finance.test.cjs
npm --prefix "$ADMIN" run typecheck
WANTISS_CONSUMER_ROOT="$PWD" WANTISS_NATIVE_PG_BIN="$WANTISS_PG_BIN" \
  WANTISS_PG_CLIENT="$GOODIES_TEST_PG_MODULE" node --test --test-isolation=none \
  handover/agent-1/dec17/wallet/wallet-contracts.native.test.cjs
```

Twenty-four Admin component checks, Admin TypeScript and the reused PostgreSQL suite passed. The PostgreSQL suite includes six scoped contracts. Admin rendering tests use synthetic RPC responses. [Sanitized execution log](../evidence/wallet-policy-editor.log)
