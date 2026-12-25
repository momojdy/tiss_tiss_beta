# Glowz and Gatherz operator handover

[Current integration and staff authority](INTEGRATION.md#operator-review-integration-receipt-and-binding-reservation) supersedes historical pending policy and 0094 statuses below.

[Issue 39](https://github.com/momojdy/tiss_tiss_beta/issues/39) permits business and independently approved operators. The [Consumer workspace](../patches/0086-consumer-hybrid-operator-drafts.patch) and [Admin inspection and Account Studio](../patches/0087-admin-hybrid-operator-review.patch) were tested together in isolation. [Admin 0087 landed at 77e9f46](SUPPLIER-REFRESH.md#separate-admin-integration-receipt). Consumer integration, staff authority, native verification and work-package acceptance remain open.

| Input | Exact revision |
| --- | --- |
| Consumer, Agent 1 v1 and Agent 4 fixtures | b3f61dcaef5c62ac248ade5e05b0a0605ed6a6c7 |
| Tiss Admin | b4ee0de3043e7792a028d555a5224da727d1ffd3 |
| Agent 4 shared catalogue introduction | 81267f0b |

## What works in isolation

The authenticated SQL routines executed in PostgreSQL 17.6 on a private socket. Chromium intercepted the app’s three RPCs and passed their actual arguments to those functions as authenticated fixture users. A test-only UUID default fixes the four newly created draft IDs to the first [Glowz](../../agent-4/dec25-hybrid/fixtures/glowz.json) and [Gatherz](../../agent-4/dec25-hybrid/fixtures/gatherz.json) business and dualIndependent examples. The client supplies null on creation. No alternate ledger, fake independent workspace or private documents are used.

| Consumer feature anchor | Operator action | Admin and CMS | Canonical record and limits |
| --- | --- | --- | --- |
| WTX-GLOWZ-C-c3caefc547d3 | Choose an approved operator, create or rename a service draft, browse or reload | Inspect exact operator and service, Vendor editor labels | A Glowz draft belongs to the selected operator. No public schedule, staff delegation, appointment or publication action. |
| WTX-GATHERZ-C-7d133be21bb2 | Select business or independent organizer, create or rename an event draft, browse or reload | Inspect exact operator and event, same Vendor editor | A Gatherz draft belongs to one operator. No client capacity mutation, ticket issuance, admission, transfer or settlement. |
| Both contexts | Explicit selection per session. Clear on background or access loss. Verify every detail and save. | Staff queue accepts projected applications and resources only under an explicit current grant. No default staff access. | Actor, feature, operator, workspace, resource, grants and revisions remain protected. Admin staff identity is distinct from the operator actor. |

The mounted test created and revised four drafts and verified ten audit entries, including one competing edit and one committed edit with a deliberately corrupted response. It verified a 51-row page boundary, decimal bigint precision, a stale revision, revoked editing, malformed scope, a late account response and staff access loss. A corrupted response shows uncertainty. The client never retries creation automatically. [Run](../evidence/dec25-hybrid/hybrid.log) · [Record and history IDs](../evidence/dec25-hybrid/scoped-records.json) · [Glowz](../evidence/dec25-hybrid/glowz-workspace.png) · [Gatherz](../evidence/dec25-hybrid/gatherz-workspace.png)

The [staff view](../evidence/dec25-hybrid/gatherz-review.png) read the same records using a fixture projection. Its staff grants, queue and detail calls are synthetic. No staff decision, real operator approval, production authentication or PostgREST transport was verified. Agent 1’s [v1 native replay](../evidence/dec25-hybrid/native-v1.log) covered all six shared examples. The [internal scheduling and capacity tests](../evidence/dec25-hybrid/verticals.log) ran separately. Those private functions cannot be invoked by the app.

## Integration order

1. Agent 1 and Agent 2 own [operator scope and v1](../../agent-1/dec25/evening/README.md) as one reviewed installation, then the private resource guards in their documented order. Do not install fixture decisions. The real decision function currently denies access. No migration version is reserved by Agent 5.
2. Integrate 0086 and 0090 together in Consumer. Admin 0087 is present at 77e9f46. The new components have no route registration. Agent 2 wires a stable scope with current Auth actor, feature and an epoch rotated on every session, permission or workspace change. The synchronous current callback must recheck that epoch. Use operatorDraftAdapter with the same stable scope. Its action callback defaults to deny. Bind separate authorized create and edit capabilities per operator. A successful view never grants either action. No automatic selection or independent business creation.
3. The adapter calls wantiss_operator_list_v1, wantiss_operator_drafts_v1 and wantiss_operator_save_v1. The latter two include p_expected_actor as a stale-session check. The server resolves authority from Auth. A write is confirmed only after one matching receipt and an exact resource read at the returned decimal revision and title. PT409 reloads the current page and 42501 clears the list. No legacy RPC fallback.
4. Admin requires active staff, live data mode and a current feature-specific review grant. Agent 1 must supply the staff read projection and decision source. Agent 2 owns Operations entry and translation bindings. Agent 3 reviews visual parity. Agent 4 should rerun under the integrated revision with actual session rotation and installed clients. Reserve new screen and interaction IDs through Agent 2 once routes exist. The two existing anchors above identify the fixture features only.

The unresolved founder decision concerns who may approve, suspend and grant each feature action. Explicitly extending Operations to these roles would expand existing reviewers’ scope. Dedicated vertical grants would require role assignment and keep current staff outside by default. Neither approach is enabled. Business application approval alone cannot authorize an independent operator or confer feature actions. No new verification or financial requirement was added.

## Same-account access refresh

[0090](../patches/0090-consumer-operator-access-refresh.patch) is required alongside 0086. [Before](../evidence/dec25-operator-refresh/control-removed-business.png), removing the business view grant in SQL removed its context button while leaving the old title and unsaved edit on screen after a same-account list refresh. The revised workspace remounts immediately on replacement of the scope or adapter. The host should memoize both for the lifetime of the same permission projection and replace them on revalidation. Ordinary parent renders must keep those references stable to preserve edits. Access revalidation deliberately discards unsaved text and requires explicit reselection. This safeguard depends on a refresh signal from the host. It cannot detect an unreported server revocation.

[After in Glowz](../evidence/dec25-operator-refresh/fixed-removed-business.png), only the independent context remained. A denied refresh cleared both contexts. In [Gatherz](../evidence/dec25-operator-refresh/fixed-removed-independent.png), removing the independent grant hid the title and form while the server reply was delayed. Only the business remained after the response. No extra saves occurred. [Logs](../evidence/dec25-operator-refresh/fixed.log) and [record comparison](../evidence/dec25-operator-refresh/placement.log) verify four unchanged draft IDs and ten audit entries. This is mounted Chromium with private PostgreSQL, synthetic grants and the Admin fixture projection. No native or production permission claim.

The control used Consumer ca7704d62332dd5d5f09bef895937aace6181af7 with the [prepared series through 0086](SUPPLIER-REFRESH.md). The fixed build included 0088 and 0090. All four operator files match the minimal sequence on aef9d035c603ac7b5d3b89278c94621c23e8e795. Admin was 77e9f4648461ac62a7b2ee7f604466f1ece62add without local edits. To replay the minimal sequence use clean detached copies of this latter pair, the environment below, and the latest published handover for the tests.

```bash
set -eu
p="$PWD/handover/agent-5"
out=$(mktemp -d)
c=$HOME_CONSUMER_ROOT
a=$TISS_ADMIN_ROOT
cp "$p/evidence/dec25-hybrid/copy.json" "$out/"
git -C "$c" apply "$p"/patches/0086-*.patch
node "$p/dec24/export-component-fixture.cjs" "$a" "$out/admin" operator-review
node "$p/dec24/export-component-fixture.cjs" "$c" "$out/before" operator-workspace
WANTISS_OPERATOR_REFRESH=control node "$p/dec25/hybrid-mounted.cjs" "$out/before" "$out/admin" "$out"
git -C "$c" apply "$p"/patches/0090-*.patch
(cd "$c" && node_modules/.bin/eslint --max-warnings=0 src/screens/operators && node_modules/.bin/tsc --noEmit)
node "$p/dec24/export-component-fixture.cjs" "$c" "$out/after" operator-workspace
WANTISS_OPERATOR_REFRESH=fixed node "$p/dec25/hybrid-mounted.cjs" "$out/after" "$out/admin" "$out"
cmp "$out/scoped-records.json" "$p/evidence/dec25-hybrid/scoped-records.json"
```

## Reproduce the historical 0086 and 0087 baseline

Use the published Consumer handover as the working directory root. Prepare two disposable checkouts at the exact inputs above with existing dependencies installed. Set HOME_CONSUMER_ROOT and TISS_ADMIN_ROOT to those checkouts, WANTISS_NATIVE_PG_BIN to PostgreSQL 17.6 binaries, WANTISS_PG_CLIENT to pg, WANTISS_PGLITE_MODULE to PGlite, NODE_PATH to the Playwright modules, CHROMIUM to Chromium and RESULTS to a new absolute scratch directory.

```bash
p="$PWD/handover/agent-5"
git -C "$HOME_CONSUMER_ROOT" apply --whitespace=error "$p"/patches/0086-*.patch
git -C "$TISS_ADMIN_ROOT" apply --whitespace=error "$p"/patches/0087-*.patch
bash "$p/dec25/replay-hybrid.sh"
```

Consumer and Admin typechecks and scoped Consumer ESLint passed. The Consumer export used installed Expo 58.1.4 with 58.1.5 requested. Admin used 58.0.26. The [combined runner](../evidence/dec25-hybrid/combined-replay.log) also passed. The record IDs, audit rows, CMS payload and editor results matched the individual runs byte for byte. [CMS lifecycle](../evidence/dec25-hybrid/cms.tap) passed 14 checks with seven unrelated opt-in cases skipped. Synthetic locale markers establish storage, publication and restoration for 23 presentation fields across five locales. Actual translation approval remains open. The mounted [Account Studio reader](../evidence/dec25-hybrid/mounted-admin.json) displayed all 23 French and Simplified Chinese fields, checked the legacy fallback and withheld publishing from the editor. English version 3 restored version 1 in the mounted Consumer fixture.

## Integrated Admin verification

The [source comparison](../evidence/dec25-hybrid/preparation.log) supersedes earlier pending Admin dispositions. 0072 and 0081 landed in c912c96. 0082 and adapted 0073 landed in 79b0a24 with the new source measurement and reviewed photo panels retained. 0076 and 0078 landed in 280eada. 0080 landed in b4ee0de. Do not reapply these patches. At b4ee0de the [Stayz replay](../evidence/dec25-hybrid/mounted.json) verified booking 0952, Garden Studio, two rooms, the exact stay, USD 99.50, retry, microsecond cursor and grant revocation. [Translation replay](../evidence/dec25-hybrid/translation/mounted.json) verified staff-bound receipts, source size review and stale form rejection. The [133 Admin checks](../evidence/dec25-hybrid/admin-main.tap) passed with a Node module-type warning. The [22 Consumer supplier tests](../evidence/dec25-hybrid/general.tap) passed on the current unchanged application source. The [hosted CI receipt](../evidence/dec25-hybrid/hosted-ci.json) records three successful workflows on Admin b4ee0de and four on Consumer 9c5b9e57. No application changes intervened on Consumer through b3f61dca. The new candidate patches are outside those CI runs. Full mounted checkout and integrated Consumer reruns are pending.

```bash
# From Consumer root with a clean unpatched Admin checkout at b4ee0de.
node --test --test-reporter=tap tests/general-{photo-labels,size-media,merchant-photo-management}.test.cjs
(cd "$TISS_ADMIN_ROOT" && node --test --test-reporter=tap tests/{stayz-country-review,general-import-phase4-8,home-market-entry,home-market-selection}.test.cjs)
node "$p/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$RESULTS/stays" stayz-admin-bookings
node "$p/dec25/stayz-admin-booking-mounted.cjs" "$RESULTS/stays" "$p/evidence/dec25-stayz-admin-booking/synthetic-admin-bookings.json" "$RESULTS/stayz-main"
node "$p/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$RESULTS/translation" general-translation-review
node "$p/dec25/general-translation-review-mounted.cjs" "$RESULTS/translation" "$p/evidence/dec25-translation/synthetic-product.json" "$RESULTS/translation-main"
```

## Same-account staff refresh

[0094 Admin](../patches/0094-admin-operator-review-scope.patch) applies directly to Admin `77e9f4648461ac62a7b2ee7f604466f1ece62add`, which already contains 0087. Consumer coordination revision `e1371f195ee03b5de59c12454375f56f28174e64`. No change to staff decisions, Auth, SQL, grants, navigation or designs.

[Unmodified Admin](../evidence/dec25-staff-refresh/control.log) retained the open record after a same-staff scope replacement and displayed contradictory rows in both verticals. [Before replacement fix](../evidence/dec25-staff-refresh/control-glowz-access-refresh.png) · [After](../evidence/dec25-staff-refresh/fixed-glowz-access-refresh.png) · [Conflicting ownership](../evidence/dec25-staff-refresh/control-gatherz-collision.png) · [Rejected projection](../evidence/dec25-staff-refresh/fixed-gatherz-collision.png).

The host should keep scope stable across ordinary renders and supply a new scope object when revalidating access. The component tears down the old review, cancels its pending reads and requires a new queue request. This requires an explicit host refresh or staff state notification. The screen cannot observe silent server changes. Changing staff or losing permission hides the existing records. The queue rejects one resource kind and ID returned for two operators, conflicting ownership for one operator, and two operators claiming the same workspace in one vertical. Separate resources belonging to the same operator are valid. These checks mirror the operator and draft uniqueness constraints in [Agent 1's schema](../../agent-1/dec25/evening/operators.unversioned.sql). Only a server permission check can authorize access.

[Mounted verification](../evidence/dec25-staff-refresh/fixed.log) covered both ownership types, foreign detail, delayed read, grant removal, grant restoration and staff change. [24 staff tests](../evidence/dec25-staff-refresh/permissions.tap) and Admin TypeScript passed. Admin has no configured lint script. [Paired replay](../evidence/dec25-staff-refresh/paired.log) reused the preceding 0090 Consumer export and a private PostgreSQL cluster. [The original four records and ten audit entries matched](../evidence/dec25-staff-refresh/verification.log). Staff projection and grants remain synthetic. No production approval, live review endpoint or installed app was verified.

To repeat, use the [0090 setup](#same-account-access-refresh) with OPERATOR_WEB set to the absolute path of its patched Consumer export. Provide CHROMIUM, NODE_PATH for Playwright, WANTISS_NATIVE_PG_BIN and WANTISS_PG_CLIENT for the private test runner. Set TISS_ADMIN_ROOT to a clean detached checkout at the Admin base with dependencies installed. The runner applies 0094 only there.

```bash
RESULTS="$(mktemp -d)/results" bash handover/agent-5/dec25/replay-staff-refresh.sh
```

## Business and independent context selection

[0095 Consumer](../patches/0095-consumer-operator-owner-scope.patch) follows 0086 and 0090 at `d1853a88bfed644312c110e9bf447f21f16e7032`. Pair with 0094 on Admin `77e9f4648461ac62a7b2ee7f604466f1ece62add`. Only operatorDraftAdapter.ts changes. The registered screen and interaction IDs remain with Agent 2. No new grant, approval, commercial action or document requirement.

The current [v1 source](../../agent-1/dec25/evening/operators.unversioned.sql) filters individual ownership by auth.uid() and enforces uniqueness on feature and business or individual. The shared list previously validated unique operator IDs alone. [Control run](../evidence/dec25-contexts/control.log) exposed a second ID for the [same Glowz workspace](../evidence/dec25-contexts/control-glowz-business.png) and [same independent Gatherz organizer](../evidence/dec25-contexts/control-gatherz-independent.png) after deliberate corruption of the intercepted list. PostgreSQL itself never contained duplicate operators. [Corrected run](../evidence/dec25-contexts/fixed.log) withheld the list and used [access recovery](../evidence/dec25-contexts/fixed-gatherz-independent.png) until a clean response arrived. Multiple distinct business contexts remain supported. Staff may review separate independent accounts. The Consumer own-account check does not apply to the staff queue.

The paired fixture preserves Agent 4's four [draft and history references](../evidence/dec25-hybrid/scoped-records.json). The extra synthetic workspace, membership, operator and approval use the Agent 1 UUID helper with suffixes 900–903 in Glowz and 910–913 in Gatherz. The injected duplicate uses suffix 890 only in the response. The extra workspace had a view grant. Both [Glowz](../evidence/dec25-contexts/fixed-glowz-readonly.png) and [Gatherz](../evidence/dec25-contexts/fixed-gatherz-readonly.png) showed no creation control there, SQL denied creation with 42501 and the extra context disappeared on revocation. Original business and independent drafts still opened and updated separately. No staff decision or hosted mutation.

### Reproduce the current pair

Use clean detached copies at the two revisions above with installed dependencies and the same Chromium and private PostgreSQL environment as [0094](#same-account-staff-refresh). Set HOME_CONSUMER_ROOT and TISS_ADMIN_ROOT to those copies. Invoke from the latest Consumer handover.

```bash
RESULTS="$(mktemp -d)/operator-results" bash handover/agent-5/dec25/replay-operator-ownership.sh
```

The script applies the isolated candidates, builds both screens and compares the control and corrected runs. The Consumer commands ran individually here. The Admin replay script then rebuilt its untouched control and candidate and repeated the paired scenario. [Validation](../evidence/dec25-contexts/verification.log) records compiler, lint and reference checks. Installed Consumer Expo 58.1.4 differed from requested 58.1.5. Testing used synthetic decisions and intercepted v1 traffic to private PostgreSQL. PostgREST, real Auth, staff decisions, route wiring, installed devices and application integration remain open.

## Scoped Operations review binding

[0097](../patches/0097-admin-operator-review-binding.patch) follows integrated 0094 at Admin 5a6dc771c94eb66bf9d1c6cbf90f3797616ecc71. Consumer 01c8c52abb3fa7a958bbbd64439f7bfeef686ff2. Agent 2, mount ScopedOperatorReview with current staff scope, one action, a live effective manage resolver and translator after the [Agent 1 installation](../../agent-1/dec25/evening/operations/README.md). Replace scope on permission changes and refresh. Never derive this access from generic business review. The component is read-only. Pending requests, grant picker, decisions and reason entry are separate. Operator actions still require the private action source. No production installation.

[Mounted replay](../evidence/dec26-review-binding/paired.log) passed on [Glowz](../evidence/dec26-review-binding/glowz.png) and [Gatherz](../evidence/dec26-review-binding/gatherz.png) with the four existing resource UUIDs and revisions. Application targets equal the operator UUID. Consumer service and event drafts keep their own IDs. The single synthetic staff session used Glowz approve and Gatherz suspend independently. Synthetic data, local permission helper and intercepted Chromium calls exercised the actual candidate SQL review and check_staff functions as authenticated in disposable PostgreSQL. No hosted grant, private function body, true PostgREST authentication or decision write. TypeScript and [24 tests](../evidence/dec26-review-binding/staff.tap) passed.

Use a detached Admin checkout in TISS_ADMIN_ROOT with dependencies installed. Set NODE_PATH to Playwright, CHROMIUM to its executable, WANTISS_NATIVE_PG_BIN to the PostgreSQL 17 binaries and WANTISS_PG_CLIENT to pg. From the latest Consumer checkout run

```bash
set -e
p="$PWD/handover/agent-5"
out=$(mktemp -d)
git -C "$TISS_ADMIN_ROOT" apply "$p"/patches/0097-*.patch
(cd "$TISS_ADMIN_ROOT" && node_modules/.bin/tsc --noEmit && node --test --test-isolation=none tests/{access,auth-routing,auth-transport}.test.cjs)
node "$p/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$out/web" operator-scoped
node "$p/dec25/operator-binding.cjs" "$out/web" "$out"
```
