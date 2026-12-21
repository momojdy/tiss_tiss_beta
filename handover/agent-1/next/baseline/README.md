# WP-05 authorized capture and isolated recovery

The previously verified 526-version comparison remains the reference. Preserve the original 28 entries without SQL and the exact source-to-hosted mapping. Rebuilding the approved schema-only starting point and applying reviewed forward upgrades are separate from historical replay.

## Access requirement

Use an existing owner-authorized, TLS-verified PostgreSQL direct or session-mode connection with read-only access for the export. A transaction-pooler connection cannot supply the retained exported snapshot. The authorized service must be able to list the eight application schemas (public, private, stayz_private, wantiss_discovery_private, wantiss_import_private, wantiss_search_private, wantiss_achievement_private and wantiss_journey_private), read the relevant catalog and role membership metadata, read Storage bucket configuration and the migration ledger metadata, and acquire the access-share locks required by schema-only pg_dump. If the existing read-only credential lacks those permissions, have an authorized database operator run the same export into a protected artifact store. Provision the connection with the workspace's approved libpq service and secret mechanism. The connector can inspect catalogs but cannot supply the native schema-only archive or its transaction snapshot. No extra hosted grant or connection has been requested through chat.

Use PostgreSQL 17-compatible client binaries. Pass a new private directory outside any repository, for example through the already-configured libpq service:

```bash
PGSERVICE=wantiss-approved-readonly \
  bash handover/agent-1/delivery3/baseline/capture-schema-only.sh "$WANTISS_PRIVATE_CAPTURE_DIRECTORY"
```

The command verifies a read-only session and captures the schema archive, catalog and effective permissions from the same repeatable-read snapshot. It includes role topology, owners and grants, RLS and force flags, columns with ACL overrides, constraints and indexes, routine fingerprints, application triggers on managed tables, Storage bucket configuration, Realtime publication membership and ledger version metadata. The schema archive contains no table data or sequence values. Keep all raw files in protected storage. The public handover carries only synthetic evidence and verification tooling.

## Restore and verify

1. Use the reference PostgreSQL version, extensions, GoTrue, Storage and Realtime prerequisites from the private catalog. Initialize clean managed schemas with the pinned Supabase services. Do not replace installed managed Auth, Storage or Realtime tables with application DDL.
2. Use `pg_restore --list` to inspect and reject table-data or sequence-state entries, then restore the approved application archive in one transaction into a disposable database. Apply reviewed application policies, triggers, grants and bucket configuration on managed schemas after their dependencies exist. Preserve the recorded ledger metadata outside runtime and replay only the approved, ordered set of forward migrations after the baseline. Do not concatenate both migration directories. Account controls already mapped to the hosted operations SQL appear exactly once.
3. Capture the restored database through the same script. Run `python3 handover/agent-1/baseline-gate/baseline/compare-snapshots.py REFERENCE_PRIVATE_DIR RESTORED_PRIVATE_DIR`. Supply `--expect-tables` and `--expect-routines` using the exact authorized snapshot counts. Compare a single expected post-upgrade source revision for changes, check cross-role scenarios using the shared test harness, verify that rollback changes only the intended objects and rehearse recovery by restoring again. Require zero unexplained catalog or effective-privilege differences and zero operational records.
4. Record exact revisions, selected versions, dependency order, role checks, rollback and recovery results, and sanitized differences. Full hosted parity remains pending an authorized complete capture.

Reproduce the updated capture fixture with `bash handover/agent-1/delivery3/tests/schema-only-baseline.docker.sh`. A second session commits DDL after the exporter takes its snapshot. The schema dump and both manifests exclude it, and disposable restore verifies grant and RLS readback. [Sanitized results](../../evidence/next-baseline-capture.log)
