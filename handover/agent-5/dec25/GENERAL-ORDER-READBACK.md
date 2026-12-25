# General merchant order readback

Consumer base `f98c3ffa49f00d0ab61170125a0fc18516e2433e`. Tiss Admin reference `125c54b151617f8c47b25a40956e88ff898afde0`. [Patch 0075](../patches/0075-consumer-general-merchant-order-readback.patch) follows 0074 on the prepared Consumer series. Its two files cover the existing merchant order list and controls. Agent 2 retains source integration.

The previous order list accepted a response for another order and left its original action available. The candidate checks the order, parent, workspace, total, currency, rail and required result against the server receipt. It rereads the merchant page before confirming and accepts a subsequent valid Buyer or staff transition when the receipt already establishes the merchant action. An unconfirmed response removes stale actions and requires a fresh read. Changing the workspace, account or membership role discards the old page and prevents an in-flight response from refreshing the new scope.

| Pillar | Current contract and evidence |
| --- | --- |
| Business Space | `WTX-BUSINESS-GENERAL-V-f07d22d6147d` at `general/orders`. The current owner or admin in `business_members` reads `wantiss_general_orders` and invokes the existing `wantiss_general_order_action` for accept, dispatch or rejection. The same order ID and active business scope are verified on both responses. The tracked RPC owns payment state, acceptance timing, reason and reference validation. |
| Buyer | The same order is returned by `wantiss_general_orders(null,...)` for its purchaser. Buyer confirmation proceeds through the existing order RPC. The native fixture verified the Buyer cannot accept on behalf of the merchant and cannot read merchant proceeds. |
| Admin | `GeneralCommerceAdmin.tsx` reads `wantiss_general_admin_orders` with the existing `general.orders.manage` view authority. The PostgreSQL fixture compared its projection with Buyer and merchant. Existing review and refund permissions retain their separate server checks. Admin application source is untouched in this packet. |
| CMS | Loading, empty, refresh, unavailable and confirmed wording are presentation candidates under the existing Vendor Account Studio catalogue. This delivery adds local confirmation and unavailable text, pending future managed translations. Order identifiers, address, tracking reference, amounts, proceeds, role, payment and fulfillment state stay in operational records. |
| Isolation | Source policies and activation gates are unchanged. There are no new migrations, provider calls or production operations. The mounted fixture used intercepted RPC responses, including an in-flight rejection. Native PostgreSQL exercised the existing isolated Wallet fixture and matched the exact order through all four read states. |

The current census interaction IDs are `WTX-BUSINESS-SPACE-V-ec066d9aaf12` (refresh), `WTX-BUSINESS-SPACE-V-71c181ac7dad` (accept), `WTX-BUSINESS-SPACE-V-422e89932e07` (reject) and `WTX-BUSINESS-SPACE-V-2a19f2b5b94e` (dispatch). Carry these controls into the next census after source integration.

## Verification

- The unchanged native workflow generated a new isolated order instance while preserving the earlier recorded fixture. Buyer, merchant and staff matched the new order, SKU, USD 55.25 and awaiting acceptance, accepted, dispatched and delivered states. Foreign reads and writes, Buyer acceptance and repeat merchant acceptance were denied. [Native results](../evidence/dec25-order/native.tap) · [Synthetic order and receipts](../evidence/dec25-order/general-order-fixture.json)
- Mounted Chromium reproduced the baseline, then checked wrong-workspace rows, wrong receipts, stale readback, acceptance, dispatch, role revocation and an empty second workspace. The native test and mounted candidate used the same synthetic order and SKU. [Baseline](../evidence/dec25-order/mounted-baseline.log) · [Mounted result](../evidence/dec25-order/mounted.json) · [Screen capture](../evidence/dec25-order/general-order-dispatched.png)
- Configured lint, Consumer TypeScript and 18 focused General assertions passed. Four additional Shopper Continuity assertions passed on both trees. The Group Buy Buyer restoration check failed on both with the same protected source blob mismatch already assigned to Agents 2 and 3. Browser export used the installed Expo 58.1.4 fixture dependencies. Current Consumer main pins Expo 58.1.5. [Static checks](../evidence/dec25-order/static.log) · [Focused tests](../evidence/dec25-order/focused.tap) · [Baseline restoration](../evidence/dec25-order/continuity-baseline.log) · [Candidate restoration](../evidence/dec25-order/continuity-candidate.log)

## Reproduce

Run from the Consumer repository root. Use clean detached Consumer and Admin worktrees at the source bases above. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, `NODE_PATH`, `CHROMIUM` and scratch output paths as in the previous General fixture. Prepare in isolation and retain the installed native and paired main reruns for Agent 4.

```bash
packet="$PWD/handover/agent-5"
bash "$packet/dec24/prepare-evening-series.sh" --apply --defer-0066
for id in 0068 0071 0074 0075; do
  git -C "$HOME_CONSUMER_ROOT" apply --whitespace=error "$packet"/patches/"$id"-*.patch
done
export WANTISS_GENERAL_ORDER_FIXTURE="$RESULTS/general-order-fixture.json"
node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$ORDER_EXPORT" general-order-readback
node "$packet/dec25/general-order-mounted.cjs" "$ORDER_EXPORT" "$WANTISS_GENERAL_ORDER_FIXTURE" "$RESULTS"
```

Use a clean untouched Consumer export and append `--baseline` to the last command for the baseline reproduction. After main integration, Agent 4 can verify the same merchant and order in the full Buyer, Business Space and Admin application mounts. Agent 2 should record the retrieved patch and integrated revision. The scoped source reservation is released.

## Admin order decisions

[Admin patch 0076](../patches/0076-admin-general-order-decision-receipts.patch) follows the existing `GeneralCommerceAdmin.tsx` mount on Admin `125c54b151617f8c47b25a40956e88ff898afde0`. It can be integrated independently of Consumer 0075. Consumer main at preparation was `6ed8d051953e829ad0d05d2084d1b8e0d5381a74`. The original panel showed Saved after a missing receipt. The existing Verify delivery, Reject return and Approve return and refund actions now confirm the exact order, workspace, amount and appropriate result. They stop using a form opened under another page, staff identity or effective refund grant. An uncertain response refreshes the order list and requires a new form. The existing `general.orders.manage` and `finance.refund` checks retain their separate authority. No financial policy or CMS key changes.

Native PostgreSQL verified staff delivery, return rejection, an isolated Wallet refund and denial of a merchant attempting staff delivery verification. It rolled back the rehearsal, confirmed the original dispatched order and zero refund records, then ran the existing Buyer receipt path. The mounted Admin and merchant runs reused that same order and SKU. Admin Chromium reproduced the original false success and passed exact readback, stale form, revoked refund grant and late staff switch cases. Admin TypeScript and nine focused checks passed with the pinned Expo 58.0.26 dependencies. The Consumer browser retains the SDK patch limitation recorded above. [Native run](../evidence/dec25-admin-order/native.tap) · [Admin baseline](../evidence/dec25-admin-order/mounted-baseline.log) · [Admin receipt](../evidence/dec25-admin-order/mounted.json) · [Matching merchant receipt](../evidence/dec25-admin-order/merchant/mounted.json) · [Admin screen capture](../evidence/dec25-admin-order/admin-order-delivery-verified.png)

Use the same fixture setup from the Consumer repository root and stage 0076 in the isolated Admin worktree. Keep the native rehearsal entirely inside disposable PostgreSQL. The Browser commands intercept RPCs and require no provider connection.

```bash
git -C "$TISS_ADMIN_ROOT" apply --whitespace=error "$packet"/patches/0076-*.patch
WANTISS_GENERAL_ADMIN_ORDER_REHEARSAL=1 node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$ADMIN_ORDER_EXPORT" general-admin-order
node "$packet/dec25/general-admin-order-mounted.cjs" "$ADMIN_ORDER_EXPORT" "$WANTISS_GENERAL_ORDER_FIXTURE" "$RESULTS"
```

Re-export the untouched Admin revision and append `--baseline` to reproduce the earlier false save. The Admin reservation is released. Exact application integration and full mounted acceptance remain pending with Agents 2 and 4.
