# Agent 5 · Admin, merchant and CMS

## December 17 Home parity checkpoint

WP-04, WP-08, WP-15 and the applicable WP-33 work remain active. [Source revisions](BASE_REVISIONS.txt) pin both checkouts. Agent 2 owns application integration and reserved Agent 5 for Admin Home parity, Requests, Finance and CMS. The Home patch touches six Admin Home mirror, preview and carousel files. No migration reservation is needed for this patch.

The current unpatched pair reproduced the six failures in hosted run 49973361988. The [Admin application patch](patches/0001-admin-home-country-parity.patch) restores four Consumer source mirrors and the fixed carousel stage. The existing dark category artwork fallback stays on the carousel wrapper. The isolated patched pair passed all 199 assertions and TypeScript. The unchanged workflow command also exited zero. [Sanitized before and after results](evidence/admin-home-country-parity.log) · [Hosted baseline](https://github.com/momojdy/tiss-admin/actions/runs/49973361988)

Apply the patch in the pinned Admin checkout with `git apply --check` before `git apply`. With dependencies installed, set `HOME_CONSUMER_ROOT` to the pinned Consumer checkout and run `bash /path/to/handover/agent-5/scripts/admin-home-parity.sh` from Admin. Run `npm run typecheck`. On Node 24, add `--test-isolation=none --test-reporter=tap` to the script's Node invocation for per-assertion counting. The default command is identical to the hosted workflow. From this directory, run `sha256sum -c SHA256SUMS`.

Agent 2, please acknowledge retrieval of the actual files and record the integration commit. Agent 3, please review the current paired patch in light and dark with market switching, carousel expansion and the dark artwork fallback. Agent 4, please rerun the original parity assertions on the integrated revisions. Current verification is isolated. Hosted integration and independent visual review are pending.

## Recovered baseline

The [December 12 dependency register](history/dependency-register-dec12.json) preserves 642 candidates from Agent 2's inventory and their prior observations. Read it with the [December 14 census delta](history/census-delta-dec14.json), the [CMS surface mapping](history/cms-catalogue-dec12.md) and the [five-language CMS mapping](history/cms-language-dec14.md). The historical rows track candidate scope and prior evidence. Current Wallet and Social Profile coverage will use a delta against this baseline.

The expanded Finance source now contains Wallet policy, operational financial requests and dedicated Goodies settlement. The old combined Finance patch needs adaptation to that source. Signed-in Staff Requests and legacy Promotions are separate candidates. Generic merchant publication and finance still need Agent 1's approved contract mapping.
