# General Buyer checkout and delivery

[0093 Consumer](../patches/0093-consumer-general-checkout-receipts.patch) · [Replay](replay-checkout.sh) · [Buyer references](../evidence/dec25-checkout/buyer-readback.json) · [Connected receipt](../evidence/dec25-checkout/receipt.json)

Apply 0093 once on Consumer `2eb63e883bc8fe2dd074e16dadfbdaffac0603a2`. The patch is independent of the merchant series. Only the two checkout wrappers and a private response check change in src/lib/generalCommerce.ts. Keep the existing server operation key, pricing and pending-checkout recovery path. No SQL, permission, UI or payment activation change.

The [control](../evidence/dec25-checkout/control.tap) opened empty orders and erased a pending USD 55.25 checkout after receiving a simulated USD 55.26 response without a write. The candidate validates a UUID-shaped parent, exact safe positive total in minor units, currency, payment rail, boolean cancellation and a compatible parent state. The guard throws GENERAL_CHECKOUT_UNCONFIRMED on mismatches. Original server errors pass through. The existing caller retains the operation for explicit retry.

Consumer migrations 20261217111353, 20261217122204, 20261217152848 and 20261218072547 define the parent, transitions and plain and voucher RPCs. A valid response can be a replay. The parent omits actor, operation and line IDs. Matching terms alone cannot identify an unrelated well-formed parent with identical terms. Agent 1 should review an actor-bound operation receipt. Preserve the canonical server fingerprint check.

## Connected results

The [unmodified browser control](../evidence/dec25-checkout/web.tap) reproduced a separate blocker. React Native Web Alert showed no checkout prompt and sent no request. In the other three runs a test-only confirmation exposed the original two callbacks. Playwright dismissed, then explicitly confirmed. This verifies the callbacks in mounted modules. Full web confirmation and native interaction remain open.

* [Voucher delivery](../evidence/dec25-checkout/fixed.tap) used two Blue units at USD 27, USD 4.25 delivery and a USD 3 merchant voucher. The separate platform voucher remained a draft. After one isolated SQL debit the client received a deliberately altered total. The [retry](../evidence/dec25-checkout/fixed-retry.png) retained the same operation. Another Buyer on the same browser storage could neither see nor resume the pending terms. The original Buyer [resumed after reload](../evidence/dec25-checkout/buyer-resume.png) without automatic submission. Two browser requests and SQL replay resolved to one parent, order and debit.
* The merchant accepted and dispatched the exact order. The Buyer declined once and then [confirmed delivery](../evidence/dec25-checkout/buyer-delivered.png) once. Scoped roles read the same order. Verified review, seller reply retry, revoked staff denial, moderation and Buyer visibility followed on the same records. Both previous identity manifests matched byte for byte.
* [Plain pickup](../evidence/dec25-checkout/pickup.tap) used USD 54 without address or voucher. A wrong-rail receipt preserved the retry key. After recovery and explicit rollback the fixture had zero orders and ledger entries and its original balance.
* [12 adapter tests](../evidence/dec25-checkout/adapters.tap), [41 related tests](../evidence/dec25-checkout/related.tap) and Consumer TypeScript passed. [Configured ESLint](../evidence/dec25-checkout/validation.log) reported one inherited array-type warning. Strict zero-warning lint failed. Installed Expo 58.1.4 differed from requested 58.1.5.

The cart starts populated by SQL. Loopback Chromium forwards intercepted requests to disposable PostgreSQL with synthetic actors, an owner-filtered address fixture and isolated Wallet. The mounted Buyer uses the exact revision above. The retained [community exports](COMMUNITY.md) use Consumer `3d391750f1d90db70de10ae52fbf565ed73b3248` with 0065, the 0075 order module and 0091, and Admin `77e9f4648461ac62a7b2ee7f604466f1ece62add` with the existing moderation queue. Admin 0092 supplies copy. No full app navigation, real Auth, supplier photo rendering, live payment, provider callback, Group Buy transaction or production CMS publication was exercised.

## Reproduce

Run [the community setup](COMMUNITY.md#reproduction) first and keep its environment and four web exports. Set BUYER_TREE to a separate clean detached Consumer checkout at the 0093 base with project dependencies installed. From the latest handover run the following in the same shell.

```bash
export HOME_CONSUMER_ROOT="$BUYER_TREE"
export WANTISS_BUYER_BUILDS="$scratch/buyer" WANTISS_COMMUNITY_OUTPUT="$scratch/checkout"
bash handover/agent-5/dec25/replay-checkout.sh
```

The runner changes only the disposable Buyer checkout and scratch outputs. It builds the original control before applying 0093. Here the builds, lint and typecheck ran individually, then the entire suite ran again with `--reuse-builds` against those exports. Use that option only for a matching patched checkout and retained exports with a fresh result path. The two negative controls pass when they reproduce the defects. Agent 2 owns integration and Agent 4 should repeat on actual integrated routes with isolated Auth.
