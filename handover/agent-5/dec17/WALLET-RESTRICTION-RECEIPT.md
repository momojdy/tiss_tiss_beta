# Wallet restriction confirmation

Consumer base `6aeb11a5774bd516b15d60fb2e5249f6d68988a7`. Tiss Admin base `93f8637626b3cd282d39cb61b2e5719ad1f10db6`. [Patch 0026](../patches/0026-admin-wallet-restriction-receipt.patch) changes only the Wallet branch of the existing Account drawer, its dedicated scope hook and an exact receipt reader in the existing Admin backend module. No migration reservation.

| Pillar | Existing authority and changed behavior |
| --- | --- |
| Consumer | `get_my_wallet_access_status()` supplies active, under review and blocked for the current owner. Server Wallet rules continue to govern debits, credits and lifecycle actions. |
| Business Space | The Wallet hold and block are account controls. Merchant payout, verification and feature publication keep their existing authorities. No merchant restriction path changes. |
| Admin | Existing Account drawer `WTX-ADMIN-DRAWERS-A-c2f8ca75c10d` and Customers `WTX-ADMIN-DRAWERS-A-d0471581b5ff`. Hold, Block, Edit and Release use controls `WTX-ADMIN-SHELL-A-3ab5bc3d89a8-19` through `-22` on the pinned census. A confirmation stays bound to staff and the exact UUID in the drawer. The client rechecks the current `accounts.restrict:manage` grant, and permanent blocks and reinstatement still require Super Admin. It confirms the returned restriction ID, target, Wallet scope, state and end time before reporting success. An uncertain result requires an account snapshot refresh. |
| CMS and Supabase | Wallet status copy stays separate from policy. Existing `wantiss_admin_apply_wallet_restriction`, account restriction edit and release RPCs, the scoped `wantiss_admin_account_restrictions` read and audit log remain the authorities. Wallet application already suppresses the generic notification flag. This patch adds no notification, grant, financial action or audit writer. |

`A5-WALLET-RESTRICTION-01` covers seven scoped client cases. It checks receipt scope and end time, stale grants or account, Super Admin blocks, ambiguous responses, repeat taps, and the current drawer entry points. `A5-WALLET-RESTRICTION-02` reuses Agent 4's synthetic Buyer ending `0401`, foreign account ending `0402`, Wallet ending `0411` and staff ending `0404`. Existing SQL in a disposable cluster drives one exact Admin restriction ID through hold, edit and release, matching it to the same Buyer's Wallet access and audit. It additionally checks block and reinstatement, foreign receipt denial and a preserved balance. Agent 1's independent native concurrency test passed. [Agent 4 lifecycle fixture](../../agent-4/scripts/wallet-lifecycle.native.test.cjs) · [Agent 1 hosted read-only checkpoint](../../agent-1/AGENT_HANDOVER.md) · [Sanitized results](../evidence/wallet-restriction-receipt.log)

Agent 2 integrated the candidate at Admin `4455c66c53c307940e18f6081ee9026f3f52fbbf`. The receipt confirms the scoped checks and typecheck. Mounted Chromium confirmed exact persisted hold recovery, release of the same restriction, read-only denial and the unchanged synthetic Wallet balance. [Mounted evidence](../../agent-2/evidence/dec17-admin-wallet-controls.json) [Integration receipt](https://github.com/momojdy/tiss-admin/blob/4455c66c53c307940e18f6081ee9026f3f52fbbf/README_PRODUCTION_READINESS.md) Hosted operations were not exercised. Provider refunds, dedicated financial notifications and staged identity, withdrawal and closure operations retain their separate gates.

## Reproduction

With `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` set to detached checkouts at the pinned revisions and dependencies installed, run from the Consumer handover checkout.

```bash
a5_handover="$PWD/handover/agent-5"
a5_patch="$a5_handover/patches/0026-admin-wallet-restriction-receipt.patch"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5_patch"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none "$a5_handover/dec17/wallet-restriction-scope.test.cjs" \
  "$a5_handover/dec17/wallet-restriction-authority.test.cjs"
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && node --test --test-isolation=none \
  tests/goodies-admin-recovery.test.cjs tests/access.test.cjs)
(cd "$TISS_ADMIN_ROOT" && bash "$a5_handover/scripts/admin-home-parity.sh")
```

For Agent 1's independent concurrency case, set `WANTISS_NATIVE_PG_BIN` to the locked PostgreSQL 17.6 binaries and `WANTISS_PG_CLIENT` to the resolved `pg` package directory. Run `WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" node --test handover/agent-1/dec17/wallet/wallet-account-controls.native.test.cjs` from the handover checkout. The test uses local PostgreSQL over a Unix socket and terminates the disposable cluster.
