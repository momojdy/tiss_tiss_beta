# Agent 5 · Admin, merchant and CMS

## December 17 Home parity checkpoint

WP-04, WP-08, WP-15 and the applicable WP-33 work remain active. [Source revisions](BASE_REVISIONS.txt) pin both checkouts. Agent 2 owns application integration and reserved Agent 5 for Admin Home parity, Requests, Finance and CMS. The Home patch touches six Admin Home mirror, preview and carousel files. No migration reservation is needed for this patch.

The current unpatched pair reproduced the six failures in hosted run 49973361988. The [Admin application patch](patches/0001-admin-home-country-parity.patch) restores four Consumer source mirrors and the fixed carousel stage. The existing dark category artwork fallback stays on the carousel wrapper. The isolated patched pair passed all 199 assertions and TypeScript. The unchanged workflow command also exited zero. [Sanitized before and after results](evidence/admin-home-country-parity.log) · [Hosted baseline](https://github.com/momojdy/tiss-admin/actions/runs/49973361988)

Apply the patch in the pinned Admin checkout with `git apply --check` before `git apply`. With dependencies installed, set `HOME_CONSUMER_ROOT` to the pinned Consumer checkout and run `bash /path/to/handover/agent-5/scripts/admin-home-parity.sh` from Admin. Run `npm run typecheck`. On Node 24, add `--test-isolation=none --test-reporter=tap` to the script's Node invocation for per-assertion counting. The default command is identical to the hosted workflow. From this directory, run `sha256sum -c SHA256SUMS`.

Agent 2, please acknowledge retrieval of the actual files and record the integration commit. Agent 3, please review the current paired patch in light and dark with market switching, carousel expansion and the dark artwork fallback. Agent 4, please rerun the original parity assertions on the integrated revisions. Current verification is isolated. Hosted integration and independent visual review are pending.

## Recovered baseline

The [December 12 dependency register](history/dependency-register-dec12.json) preserves 642 candidates from Agent 2's inventory and their prior observations. Read it with the [December 14 census delta](history/census-delta-dec14.json), the [CMS surface mapping](history/cms-catalogue-dec12.md) and the [five-language CMS mapping](history/cms-language-dec14.md). The historical rows track candidate scope and prior evidence. Current Wallet and Social Profile coverage will use a delta against this baseline.

## December 17 operational guard checkpoint

[Admin Finance and signed-in Requests patch](patches/0002-admin-finance-and-requests.patch) applies independently of Home. It keeps Wallet policy, existing refund/adjustment requests, and dedicated Goodies settlement in their current renderers. The unconnected generic settlement, payout and reconciliation tabs and drawers show explicit unavailability, and signed-in staff see the existing Super Admin fallback instead of a prototype request list. Role templates, durable Requests and generic Finance operations still need approved authorities.

[Legacy Business Space Promotions patch](patches/0003-business-legacy-promotions.patch) preserves the managed copy and Goodies branch. The legacy query remounts per account and workspace. Refresh, failed reads and malformed list responses cannot show stale mutation actions or a successful empty state. This protects the current presentation while generic promotion reads, submissions and review remain unresolved. The Consumer application snapshot used for this checkpoint was `5bc4fd0d99d7c8d28c264b3bce86825634bb667f`. Its application source matches the paired Consumer base above.

The Admin guard suite passed 6/6 and Consumer Promotions passed 4/4. Both type checks and the configured Consumer lint passed. Run the three `*.test.cjs` files under [scripts](scripts/) from the corresponding checkout using `node --test`, or set `TISS_ADMIN_ROOT` and `HOME_CONSUMER_ROOT`. [Sanitized results](evidence/operational-guards.log) · [Earlier authority and founder decision record](history/merchant-admin-authority-dec14.md)
