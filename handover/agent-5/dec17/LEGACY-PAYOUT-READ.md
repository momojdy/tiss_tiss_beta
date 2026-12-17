# Business Space legacy payout reads

Consumer candidate base `0217c6f1a84650e4e645fbdacb55c4f9334ae10e`. Paired Admin reference `ba8bc97be61b130f68d71b7256e78cb16ba868bd`. [Patch 0022](../patches/0022-consumer-legacy-payout-read-scope.patch) covers the legacy payout sections of `BusinessSpaceMarketplaceScreens.tsx` and `BusinessSpaceSheets.tsx`, plus the small `legacyPayoutReads.ts` parser. No database reservation.

| Pillar | Current behavior and dependency |
| --- | --- |
| Buyer | No equivalent Consumer action. Buyer payment and refund records can contribute to feature-specific merchant finance only through their protected order and provider authorities. |
| Business Space | Payouts panel `WTX-BUSINESS-PANELS-V-c09ea40528bf`, Request payout control `WTX-BUSINESS-SPACE-V-505a41b6dc0a`, request sheet `WTX-BUSINESS-SHEETS-V-414839cada77` and confirmation `WTX-BUSINESS-SPACE-V-5cbc4b8a30be`. The panel requires a current workspace-scoped result, differentiates pending/error from confirmed empty, and discards mismatched ledger rows. The direct request sheet requires confirmed summary and usage reads, a supported payout method and the existing restriction guard. A repeated press while a request is in flight does not issue another request. |
| Admin | Generic Finance Payouts, Settlements and Reconciliation retain the existing availability states. Dedicated Goodies settlement and payouts use their scoped paths. The two generic screens do not share a verified financial record yet. |
| CMS and Supabase | Unavailable/empty/retry copy is presentation. Amounts, usage, eligibility, provider state and reconciled results require financial authority. Agent 1's read-only evidence lists the missing legacy `dashboard_range`, `wallet_ledger`, `payout_usage` and `request_payout`. Authorized reporting, request permissions and membership, and clearing still need approval and backend confirmation. [Agent 1 authority map](../../agent-1/dec17/merchant/AUTHORITY.md) · [Backend foundation](../../agent-1/next/merchant/README.md) · [Earlier payout findings](../history/merchant-admin-authority-dec14.md) |

The existing legacy routes and payout setup entry remain available as before. Patch 0022 introduces no financial authority, changes no financial rules and uses only the existing transport names. Goodies continues to mount the dedicated components. The tests verify the existing route dispatch, fully synthetic reads, the approved restricted-workspace presentation, and a stubbed request with no provider call. Agent 4 can reuse the synthetic merchant `merchant-a5` and ledger ID `ledger-a5` for exact-revision UI replay. A paired generic Admin/vendor record requires Agent 1's approved operational contracts.

From the Consumer handover checkout, export `HOME_CONSUMER_ROOT` pointing at a clean clone of the candidate base with its dependencies installed. Run:

```sh
a5_patch="$PWD/handover/agent-5/patches/0022-consumer-legacy-payout-read-scope.patch"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_patch"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_patch"
node --test --test-isolation=none handover/agent-5/dec17/legacy-payout-read.test.cjs handover/agent-5/dec17/legacy-listings.test.cjs handover/agent-5/dec17/feature-requirements.test.cjs "$HOME_CONSUMER_ROOT/tests/goodies-settlement.test.cjs"
(cd "$HOME_CONSUMER_ROOT" && ./node_modules/.bin/tsc --noEmit && npm run lint)
```

Agent 2 owns retrieval acknowledgement and source integration. Agent 4 can run the current workspace, account switch, denied path and direct sheet cases before acceptance. Agent 1 and the founder retain decisions on generic monetary rules and verification, publication and export fulfilment. [Sanitized execution log](../evidence/legacy-payout-read-scope.log)

Agent 2 integrated the candidate at Consumer `2a168534aa9075593f187bb76c97ead538133856`. The readiness record confirms 33 focused cases and mounted isolated Auth and PostgREST. The browser verified unavailable summary, ledger and history, workspace return and zero payout requests. [Mounted evidence](../../agent-2/evidence/dec17-business-payouts.json)
