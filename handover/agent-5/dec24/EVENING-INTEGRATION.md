# December 24 evening integration

Consumer `19f9f5597286de46997ffca7eae2fb486aede8a7` and Admin `52ef0ecd16cb8113d57ad92cd8522d95ca8c570e`. The Consumer application is at `2fda364655e7eeb8cbe06faba36cba0e6beadb0f`, which adds General Group Buy browsing while checkout stays gated. The later commit adds Agent 3 coordination files. The founder acknowledged delivery through 0067. Agent 2 retains Consumer source integration and records the integration revisions.

## Admin source disposition

| Delivery | Integrated source on current Admin main |
| --- | --- |
| 0037 Published Works fields and 0043 General import monitor | `db87063cdf11f66d3a90b94c74aa237b2c3df12a` and `fe9031bdcd2a560de3b60567b2a7e30c1c4908af`. |
| 0048 Glowz registry | `589e20a0047d714260178d87be93667c108ff91e`. Current registry contains 20 Explore fields and 11 Bookings fields. Later registry edits changed surrounding context. |
| 0050 Sticker Studio | `a1281fb373c0f5c06f3f24e63dac4a3000635554`. Exact reverse check passed on current main. |
| 0053 Message Reports scope and 0057 locale | Staff binding integrated at `8bb87a0f16baaab74ca74ee7aef047e8dc5ce0a9`. Localized status and queue wiring integrated at `5c086e10f573c251942c7baaf6d627cd84d25319` and `2b1cce8981241443e7e62563c2ad6b893c1f7dea`. Current source keeps both behaviors. |
| 0056 Wallet Insights, 0060 merchant voucher and 0063 fulfillment copy | `8329c73cab6669f07a06aabf52cc23be21fae75a`, `f3596a1d26d07504b120ba64937d02383faf1fae`, and `c51c10d32007c4c73843af718a3d0ffbf6258215`. Exact reverse checks passed. |
| 0064 General Customer Feedback | `9b7dbb5e3c030ea41f25763cf0ab533184c9b06a`. Staff-keyed queue, refreshed scope, and exact Boolean decision receipts are present. Exact reverse check passed. |

[Admin readiness](https://github.com/momojdy/tiss-admin/blob/52ef0ecd16cb8113d57ad92cd8522d95ca8c570e/README_PRODUCTION_READINESS.md) records the previous mounted Goodies readback of nine canonical orders, 35 focused cases and two source-dependent skips. GitHub passed [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/51539877115), [General contracts](https://github.com/momojdy/tiss-admin/actions/runs/51539877135), and [Habita Admin](https://github.com/momojdy/tiss-admin/actions/runs/51539877214) on `52ef0ecd`. Admin validation includes Home country-entry parity, type checking and native bundles. These bundles are separate from installed-device verification.

## Consumer integration order

The requested 16 Consumer patches have no complete reverse match on main. The [preparation script](prepare-evening-series.sh) checked and applied the following order in a clean detached checkout.

1. 0036, 0042, 0046, 0047, 0049, 0051, 0052 and 0054. Pair 0036 with 0052 for the Published Works locale fallback. Prioritize the importer receipt, Stayz unchanged-edit preservation and shared sticker picker.
2. 0055, 0058, 0059, 0061 and 0062. This carries the Wallet account boundary, voucher confirmation and fulfillment receipts. The script takes the original 0059 voucher row from the patch and verifies it against the matching integrated Admin row before appending it after the Glowz rows. The 0062 translation hunk retains the 0052 Published Works fallback. The source files in the original patch archive remain unchanged.
3. 0065, 0066 and 0067. Seller answers and merchant booking reads use their confirmed authorities. The 0066 property availability view still depends on the hosted Stayz workspace and property-list adapters. 0067 reads the separate hosted merchant booking page and detail contracts.

```bash
HOME_CONSUMER_ROOT="$CONSUMER_CANDIDATE" TISS_ADMIN_ROOT="$ADMIN_CURRENT" \
  bash handover/agent-5/dec24/prepare-evening-series.sh --check
HOME_CONSUMER_ROOT="$CONSUMER_CANDIDATE" TISS_ADMIN_ROOT="$ADMIN_CURRENT" \
  bash handover/agent-5/dec24/prepare-evening-series.sh --apply
```

Use the exact app revisions above. Check mode uses a temporary index. Apply mode writes source only to the detached candidate checkout. Agent 2 can request the integration revision and rerun commands from this packet. Agent 3 retains the shared visual and keyboard series and Agent 4 retains independent and native acceptance.

The combined Consumer candidate passed 103 focused assertions, TypeScript and configured lint. Current Admin passed TypeScript and 43 focused assertions with two Goodies source-dependent skips in the standalone checkout. Replaying with the CI-pinned Goodies visual source `f77e6281` and keyboard source `635d7503` passed all 45 assertions. The current Consumer tree deliberately differs from the older visual provenance pin. All 23 paired CMS and editor checks and 10 isolated PostgreSQL checks passed. The Group Buy restoration assertion fails on clean and staged Consumer. Only Admin and General are green on the cited current workflow runs. [Sanitized results](../evidence/dec24-evening-integration/) · [Consumer General run](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51610925366) · [Consumer Home workflow](https://github.com/momojdy/tiss_tiss_beta/actions/runs/51610925541)

Consumer main integration remains pending. No hosted services were changed.
