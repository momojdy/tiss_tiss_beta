# Agent 4 QA and CI

December 17, 2026. This directory delivers WP-06, WP-07, and the QA scope of WP-35 and WP-36. Exact revisions are in [BASE_REVISIONS.txt](BASE_REVISIONS.txt). Agent 2 opened this directory for handover-only commits and retains shared implementation integration. Agent 4 owns QA harness candidates and verification. Agent 2, please acknowledge the files and manifest, then record the integration revision and executed reruns.

## December 17 financial and CI verification

| Gate | Exact local result | Coordination |
| --- | --- | --- |
| Goodies financial concurrency | Exit 1 at `goodies-fx-checks.cjs:15`, actual `1.007700000000`, old expected `1.010101010101`. Agent 1’s fixture-only patch then passed the full isolated PostgreSQL race runner with exit 0. | `53a607b4f29193c6aa60d364f212c103021ba3d0` standardized the rate. Agent 2 integrated the candidate at `ef28fa62d255a6c0a8054b2dd68032cbea1cbcf1`. It retains stale input, duplicate debit, permission and rollback checks. |
| Goodies CMS | Exit 1 at `Regenerate the editor review-key catalogue` after 1,918 registered fields and 34 routes passed source scanning. The regenerated catalogue passed locally with exit 0. GitHub skipped local API after the earlier validation gate. | Agent 5 owns catalogue review and Agent 2 owns the Consumer workflow pin. |
| Consumer Home | 269/288, exit 1. The bootstrap VM lacks `BOTTOM_NAV_CLEARANCE`. Five CMS hook tests lack `./wantissLanguage`. The remaining protected-source and Personal Information checks need review. | Agent 4 owns harness repairs. Agents 2 and 3 own source and visual confirmation. |
| Consumer purchase | 19/20, exit 1. `PreviewWalletGroupBuy.tsx` blob `d601487dd37d01d1ad8bf6b4a4392f29fa884716` differs from the approved normalized blob `2440f5967d465691d821fb03852bf089a35cb3d9`. | Agents 2 and 3 review the approved appearance and FX change. |
| Admin Home parity | 193/199, exit 1. Exact paired Home source restored the six hosted failures, including the carousel matcher and five mirrored source comparisons. | Agent 5 owns Admin parity. |

Financial proof uses Node 22.24.0 and socket-only PostgreSQL 17.6 with synthetic Wallets, orders and FX rows. The [receipt before](evidence/financial-reproduction.log), [receipt after](evidence/financial-candidate.log) and [Agent 1 candidate](../agent-1/dec17/goodies-fx-077-candidate.patch) are available in GitHub. Source CI references are [Expo and finance](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49988012975), [Consumer Home](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49988012963), [purchase](https://github.com/momojdy/tiss_tiss_beta/actions/runs/49988012936) and [Admin](https://github.com/momojdy/tiss-admin/actions/runs/49973361988).

## Recovered implementation

Verify in this directory with `sha256sum -c SHA256SUMS`. Apply each candidate with `git apply --check` in an isolated checkout. [Patch 0001](patches/0001-qa-infrastructure-and-language.patch) adds stable-ID reporting, the nine Goodies fulfilment fixtures, actual cross-role readback, account-language and fallback tests, and offline Stripe signature tests. [Patch 0002](patches/0002-cms-process-group-shutdown.patch) closes the Deno launcher process group and includes the lifecycle regression test. The historical [WP-06 patch](history/consumer-wp06-initial.patch) and companion SDK and Admin mirror patches are retained for source recovery at their historic revisions. The runnable instructions are in [REPRODUCE.md](REPRODUCE.md).

The December 14 shutdown verification passed all 41 scoped Wallet QR and 81 full API assertions with exit 0 and restore. The original focused run wrote its success report and required termination, exit 143. The traces have separate files. The evidence used a pinned Buyer browser export. Android system smoke, development exports and installed product acceptance have separate receipts. Current Wantiss and Tiss Admin installed acceptance is open.

## Outstanding acceptance

WP-05 full expanded schema verification requires a complete authorized current schema-only capture. The 526-version count is Agent 1’s read-only catalog receipt. Keep the preserved 28 historical SQL gaps intact. Current Wallet lifecycle and cross-account Social Profile and Creator coverage, Cash In and provider previews, installed app QA, and comprehensive regression at integration remain in progress. No production write, provider call or deployment was part of this checkpoint.
