# Migration and schema reconciliation

## WP-00 read-only baseline · 2026-12-09

The Consumer and Tiss Admin client configuration refers to the same Wantiss Supabase project. The connected project's read-only migration ledger returned 494 versions. The latest ledger version by timestamp is `20261206160838`. Addendum 01 version `20261209060000` is absent from that ledger.

| Source comparison at programme entry | Count |
| --- | ---: |
| Consumer tracked SQL migration paths | 319 |
| Tiss Admin tracked SQL migration paths | 67 |
| Common migration paths | 51 |
| Common paths with identical Git blob hashes | 51 |
| Consumer-only paths | 268 |
| Tiss Admin–only paths | 16 |
| Consumer filenames whose numeric version also appears in the live ledger | 217 |
| Tiss Admin filenames whose numeric version also appears in the live ledger | 43 |

The source baselines are recorded in the [preflight register](DEPENDENCIES_AND_BLOCKERS.md). Numeric version overlap is metadata evidence. WP-05 still needs to reconcile the deployed objects, historical alternate versions, dependency order, and rebuild and upgrade behavior against an isolated target. These counts establish neither the number of pending migrations nor the safety of concatenating and replaying both migration directories. Production migration execution is gated separately.
