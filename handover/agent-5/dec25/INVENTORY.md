# General merchant draft and quantity pricing confirmation

[0096 patch](../patches/0096-consumer-general-inventory-confirmation.patch) · [Reproduction](replay-inventory.sh) · [Mounted results](../evidence/dec26-inventory/mounted.log) · [PostgreSQL](../evidence/dec26-inventory/native.tap)

Consumer `4b970450ba47d90ee2bd0d706dd6488f0355d027`, Admin `77e9f4648461ac62a7b2ee7f604466f1ece62add`. Agent 2, preserve the quantity changes on main. For this exact base apply 0083–0085 using the script's context adjustment, then 0096. The earlier 0083 import hunk conflicts with the new type import at full context. The [verified output](../evidence/dec26-inventory/checks.log) matched the isolated merge byte for byte. Merge with other unintegrated editor work separately. No Admin or migration changes.

Business Space WTX-BUSINESS-GENERAL-V-6b6e081b6da9 previously ignored the variant receipt and reported a successful tier save after an inconsistent response. The patch compares both the write response and fresh business-scoped wantiss_general_get_draft before showing the updated form. It checks draft identity, state and revision, currency, primary market, requested extra markets on readback, parent prices and stock, and the exact set of variant IDs with names, source links, prices and quantities. The pricing action verifies scope, minimum and every tier in order. A failed confirmation removes the previous actions and offers a read-only reload. No automatic resubmission. A saved subset can persist on the server. Reloading does not reconstruct missing rows.

**Scope limit** This checks what the editor submitted. It cannot detect omissions already present when the editor opened or recover a truncated external MCP request. Supplier options are distinct from merchant inventory. Do not infer authorization to sell every supplier option. Keep affected products unpublished until the complete intended SKU set, prices and stock have been verified. Agent 1 and Agent 2 should coordinate connector completeness checks and actual integrated route tests.

## Evidence

* Chromium used the prior synthetic merchant and draft with intercepted responses. The [original](../evidence/dec26-inventory/control-short.png) displayed 150 of 170 submitted options. The [candidate](../evidence/dec26-inventory/fixed-short.png) withheld confirmation on truncation, a price mismatch and wrong tier scope. Full reordered inventory and correct terms succeeded. Seven scenarios each executed one write and one readback.
* Disposable PostgreSQL used the existing General merchant 1810 and operation 1989. Variants 5000–5169 map to S0–S169. The server accepted a deliberately shortened matrix. The check caught it and the test rolled back. Full readback matched 14,365 units. Five corruptions failed verification. Product and SKU tiers passed and a foreign merchant was denied. The first pricing attempt without rights was denied. The positive fixture explicitly supplied synthetic rights. Existing kit, media, publication and browse-only Group Buy checks passed separately in that database.
* The SQL fixture loads only the pricing prerequisites and relevant RPC definitions from 20261225123000, 20261226091500 and 20261218135223. No full migration replay, hosted connector, installed device or integrated app claim. [Eight related tests](../evidence/dec26-inventory/related.tap) and TypeScript passed. Scoped ESLint retained one JSX warning. Installed Expo 58.1.4 differs from requested 58.1.5.

Use a clean detached Consumer tree with installed dependencies in HOME_CONSUMER_ROOT. Set CHROMIUM, NODE_PATH for Playwright, WANTISS_NATIVE_PG_BIN for PostgreSQL 17 and WANTISS_PG_CLIENT for pg. Run from the latest handover. The commands ran individually and the replay wrapper passed shell syntax validation.

```bash
RESULTS="$(mktemp -d)/inventory" bash handover/agent-5/dec25/replay-inventory.sh
```
