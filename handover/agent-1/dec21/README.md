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
