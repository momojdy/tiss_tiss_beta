# December 21 register delta for Agent 2

Consumer 934f9731271fd1444efebd953a750b730a4e3ad0 and Admin 94f24651a2ec8d7a4d58a9ebaa3cc5f706c567f2. Handover tests only. No new migration numbers. Agent 4 should accept on the final integrated revision.

## WP-05

Run fingerprint.sql and contracts.sql in a read-only session. JSON receipts carry aggregate metadata only. The scoped digest covers table columns, constraints, policy predicates, routine definitions and selected role privileges. It complements the protected full comparator. Eight schemas include the routines-only stayz_private. 274 tables all have RLS, 1009 routines across the eight scopes. For a protected comparison follow [the capture procedure](../next/baseline/README.md). Keep the approved historical reconstruction separate. Full current parity, dependencies on managed services and complete restore await the private export. Never replay both directories.

Run dec17/capture-ledger-fingerprints.sql privately and use python3 dec17/compare-ledger.py PREVIOUS526 CURRENT642 CONSUMER_DIR CONSUMER_REV ADMIN_DIR ADMIN_REV from the handover root. All 526 prior entries including 28 without bodies persist. Of 116 additions, 110 match by fingerprint. The five same-version variants in ledger.json match after ignoring full-line comments and whitespace, a triage signal only as whitespace can affect literals. Keep hosted 20261219113045 (General set-based reads) separate pending authoritative source reconciliation. Never infer missing history.

## WP-14 and messaging

No exact versions, alternate ledger markers or current staged RPC signatures for 20261217071220, 20261217134401/2 or 20261217143801/2. Recheck before any rollout. Stage the cursor independently. The legacy seven-row fallback repeats rows under concurrent insertion. The screen deduplicates by category and ID. Only the cursor proves stable traversal. Stage quote lock before Finance review with the integrated provider and UI gates closed. Current PT409 stale-quote semantics passed both rails against published 0.77% pricing. Keep refunds after credit under review. Stage owner binding before private cursor refresh with its prerequisite unread RPC. Production still exposes only the legacy signatures checked. No equivalent implementation identified.

## Reproduction from Consumer root

Use Docker, jq, Python 3, Node with Consumer dependencies and native Postgres 17.6. Set WANTISS_NATIVE_PG_BIN to the directory containing initdb and pg_ctl, WANTISS_PG_CLIENT to the absolute pg module path.

```bash
h=handover/agent-1
bash "$h/delivery3/tests/schema-only-baseline.docker.sh"
WANTISS_DELIVERY3_ROOT="$PWD/$h/delivery3" bash "$h/baseline-gate/tests/snapshot-comparison.docker.sh"
bash "$h/dec21/staged.sh"
```

Synthetic fixtures only. The expanded comparator initially rejected the old one-table fixture expectation. The expected five tables now include one RLS probe per added schema. The negative tests remain required.

## WP-35 advisory and preview alerts

Base 4da011f133106c39526543ff9656db107e6239fe, paired Admin unchanged. Run node handover/agent-1/dec21/preview.test.cjs with the native variables above, then node supabase/operations/preview-inbox/worker-test.cjs. PostgreSQL uses a local net.http_post sink. The worker runs with mocked fetch. No external send. Tests cover session ownership, role grants, confirmation, wrong guesses, concurrent claims, preference checks, muted messages, token transfer, stale jobs, revocation and teardown. See preview.log. Consumer lint and tsc --noEmit passed in a clean main checkout after npm ci --ignore-scripts. The older dependency tree lacked expo-updates.

Agent 2 can reserve preview-guard.unversioned.sql after 20261220072600. It enforces the existing one-minute limit across concurrent sessions, confirmation and opt-out. It retains only hashed throttle keys and expiry, with opportunistic cleanup on registration. Opt-out remains immediate. For teardown run preview-guard.rollback.sql before the existing operations/preview-inbox/disable.sql. In-flight sends already claimed cannot be recalled. The worker returns generic content, apart from verification codes. Expiry blocks use, it does not guarantee physical deletion during inactivity. No changes applied to hosted services.

The security advisor still reports all five categories. contracts.sql and authorities.sql are read-only. The guard field is a text hint, never authorization evidence.

* Anonymous definer execution covers nine public functions for published CMS, public Goodies, Stayz bookability, Konsoliss and Frenzies. Public reads are plausible. Verify exposed fields, moderation and feature activation per RPC before closure. Avoid revoking required discovery access wholesale.
* Authenticated callers have 484 public definers. The worker claim is denied to both client roles. Registration is session-bound but its original resend control failed in isolation. Apply the tested guard only after approval. Individual role checks outside the exercised contracts remain open.
* All 166 no-policy application tables default to deny under RLS for ordinary non-owner roles. Service, owner, definer and bypass paths require separate review. Do not add permissive policies to silence this warning.
* pg_net is the public-schema extension. Review provider-supported relocation and its dependencies including preview delivery before changing it. Avoid dropping it.
* Leaked-password protection is a hosted Auth setting. Request separate founder authorization to enable it, then verify signup and password reset with isolated Auth and retain the previous setting for rollback.

All hosted SQL, Auth and extension changes require separate approval. Independent acceptance by Agent 4 remains pending.

## WP-19, WP-20 and General merchant convergence

Consumer c3977094b0eb41a6acf49ac1d33d3555187dae57, Admin unchanged. The tracked Goodies stock writer admitted a change in a disposable fixture when the owner lost membership during the row wait. The new shared manager lock holds the existing owner/admin membership through commit. The feature functions recheck their own rules after waiting. The direct helper has no client grants. General and Goodies restrictions are distinct. Stayz staff review repeats both existing permission checks after acquiring the listing. This covers revocation during the tested waits. It does not serialize every possible change in account restrictions or the underlying staff service.

Agent 2 should first compare merchant-bodies.sql with the private current catalog. Nine body digests match the tracked sources exactly. The two Stayz adapter bodies are absent. Do not introduce the adapter by running these replacements alone. Verify function signatures, owners, search paths and grants separately. Install manager-lock.unversioned.sql once in a reviewed transaction before any feature change. Generate each candidate independently with the commands below. Each forward transaction checks body provenance and dependency presence. For Stayz first verify the existing discovery and workspace dependencies including 20261206170826. Reserve versions centrally. Roll back only a matching isolated upgrade using the same generator with --rollback in reverse order. Drop private.wantiss_lock_workspace_manager(uuid) only after all consumers are restored.

```bash
d=handover/agent-1/dec21
python3 "$d/verify-bodies.py"
node "$d/merchant.test.cjs"
bash "$d/stayz-qa.sh"
for target in goodies stayz general publication
do
  python3 "$d/merchant-upgrade.py" "$target"
done
```

See merchant.log. The native harness uses the existing synthetic Stayz core and scoped authority fixtures. It reproduces the original stock race and checks six real PostgreSQL lock waits, cross-tenant isolation, staff denial, stock validation, publication, moderation reset, rejected products, General revision handling, disabled feature, revoked manager, revoked reviewer and rollback body parity. The QA script injects only candidate setup into a temporary copy of Agent 4's nine-record test. Agent 4 still owns independent acceptance.

Agent 5 should keep application documents under submit_business_application_document and the current staff verdict and review RPCs. Keep open_my_catalogue_workspace scoped to its existing application and account gates. General uses general_member plus the active feature for drafts, wantiss_general_publish for publication and its separate moderation and market checks. Importer member_allowed requires verification and distinguishes owner from admin. Goodies retains its availability and restricted-product moderation rules. Stayz uses property and staff publication authorities. See the existing next/merchant projections for workspace and Finance. The six generic legacy functions and business-docs remain absent. Keep unsupported promotions, reporting, exports and generic stock operations unavailable. No commercial authority, pilot or settlement was added.

## General publication and recovery increment

Base 69f6dca7619da29ec8eced244a0f33c7f905564e, Admin unchanged. Use the publication target after general. It locks the existing product and rechecks current workspace membership, General restrictions and publication grants after the wait. An absent settings row now denies publication. The additional seventh blocked-write case covers publication. Two sessions publishing a reviewed draft returned the same product with one SKU, exact stock and one media link. Negative tests require staff review and ready photos. No pilot was enabled. Synthetic settings belong only to publication.fixture.sql. Remove all fixtures with the disposable cluster.

Run catalogue.sql privately and python3 handover/agent-1/dec21/catalogue.py against the approved receipt. All 11 scoped current bodies match after accounting for two tracked dynamic edits by 20261219182202 and the recovered Arrivals visibility predicate. The hosted-only 20261219113045 changed three reads. Later tracked replacements superseded the earlier shop and discovery definitions. The recovery-only SQL reproduces the remaining Arrivals effect from 20261219065911 and the 20261218201843 visibility authority. It refuses unexpected bodies, verifies the resulting fingerprint and skips an already reconciled definition. Never run this on hosted Supabase or assign it a ledger version. The ledger entry remains hosted-only. This is current-body equivalence, not an authentic replay. The calendar test isolates counts with synthetic detail projections. It checks the actual set-returning visibility rule, restrictions, feature withdrawal, grants and rollback. See catalogue.log.

definers.sql summarizes all exposed public SECURITY DEFINER bodies. All have a configured search path. The nine anonymous functions have no direct write keywords. Counts are overlapping text indicators and do not prove authorization or absence of delegated writes. The authenticated role has 280 write-keyword candidates. Keep the advisory open until role-by-role checks cover the remaining contracts.

## WP-20 booking deadline

Consumer c7e72554b250be7ad1a963857cb4763873eb276c. Hosted metadata supersedes the old 20261014173000 booking implementation. The current legacy create RPC returns unavailable. The active quote routine binds the payer and uses USD. Cancellation delegates to a private refund authority. Do not import earlier financial logic.

The current quote routine admitted an expired booking when the Wallet wait crossed the deadline in isolated PostgreSQL. The unversioned Stayz deadline candidate checks real time again immediately after the Wallet lock, before reservation and debit. A previously completed quote still returns its booking on retry. Existing cancellation, host payout, promo and refund rules stay untouched. The corresponding rollback validates the reconstructed original digest before removing the guard. Agent 2 should check the current function digest and definition metadata before reserving a version.

Agent 4 can run stayz-body.private-input.sql through approved read-only catalog access. Save the returned single-row JSON array in a protected location outside any repository. Set WANTISS_STAYZ_BODY to that file and run node handover/agent-1/dec21/stayz-deadline.test.cjs with the native test environment. The test pins the body before use. It uses synthetic relations, availability and notification helpers, without external delivery. See stayz.log. It verifies time of arrival, deadline, cross-account denial, one concurrent USD 12.34 debit from USD 100, retry after expiry, grant preservation and rollback. It does not establish live trigger, inventory, payout or refund parity.

## WP-21 Glowz persistence

Consumer d3b016e11be62dad02135a3e2947e60df4a85302, Admin 94f24651a2ec8d7a4d58a9ebaa3cc5f706c567f2. Agent 2 owns both hunks in glowz-account.patch, including the unreserved App.tsx wiring. Apply only in an isolated checkout. The host remounts on the authenticated buyer session key. The adapter captures the account for every read, write and removal. Guest state stays in memory. Never auto-assign the earlier shared snapshot to a signed-in buyer. Preserve its bytes until approved cleanup. The original local sample data remains a placeholder.

```bash
git apply --check handover/agent-1/dec21/glowz-account.patch
git apply handover/agent-1/dec21/glowz-account.patch
npm ci --ignore-scripts
WANTISS_CONSUMER_ROOT="$PWD" bash handover/agent-1/dec21/glowz-auth.sh
node_modules/.bin/tsc --noEmit
npm run lint
```

Use Docker with the three pinned images, openssl and jq. The two real local GoTrue sessions exercise the adapter with a synthetic shared memory store and a host source check. This does not cover native AsyncStorage, encryption at rest or mounted navigation. Agent 4 should switch accounts in an installed app with delayed persistence. Agent 3 retains presentation. The catalog probe found no named Glowz relations, routines or buckets. It cannot rule out shared authority under other names. Agent 5 should identify approved provider and schedule ownership before adding booking mutations. Do not infer pricing, deposits, cancellation or settlement from the sample.
