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
