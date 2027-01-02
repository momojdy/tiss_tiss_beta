# Frenzies practice operations

The eight games use virtual credits. Load Lock Ship is excluded. No hosted change, monitoring subscription, notification, paid feature or release is performed by the drill.

## Hosted status and release decision

The Wantiss Supabase project received the operations migration as version `20270102113921` and the monitor as `20270102115817`. These hosted versions map to the SQL files ending in `frenzies_practice_operations.sql` and `frenzies_practice_monitor.sql`. Compare names and contents before replaying migrations with different local timestamps. Eight admission triggers were enabled, no game was paused, and both client roles were denied the operator schema. No production pause or synthetic customer match was performed.

Cron job 36, `frenzies_practice_monitor`, samples every 15 seconds. Three successive hosted samples through 11:59:17 UTC on 2027-01-02 contained eight games with no unhealthy jobs or stale games. This is a point-in-time verification. The job writes seven days of private aggregate history. Database log warnings mark the start of an incident and a log entry marks recovery. A game is stale after two samples more than 30 seconds overdue. A worker is flagged if absent, disabled, missing a successful run for two periods plus two seconds, or reporting two consecutive failed completions. The check reads the latest 1,024 Cron runs. If run logging is disabled or volume grows, review that window.

```sql
select sampled_at, unhealthy_jobs, stale_games, games
from frenzies_ops.samples order by sampled_at desc limit 5;
```

Treat no rows or a latest sample older than 45 seconds as a monitoring failure. Verify independently in Supabase Cron. External notification delivery, an independent heartbeat and mobile crash alerts are unverified. No responder was assigned. To retire monitoring, run [monitor rollback](../../scripts/frenzies-review/rollback-monitor.sql) in one transaction first. Retention stops. Archive or deliberately dispose of the samples under the agreed retention policy before dropping the operations schema.

**Production decision remains on hold.** No new binary, OTA update or store submission was released. The last completed Expo builds found were Android preview `457614d0-57ff-44c1-978a-d0a8fe6e4e9a` and iOS development simulator `37d2b7b0-c1ad-40f7-b560-ff7d8747898e`. Neither provides physical-device evidence for this release.

### Physical acceptance record

Use a signed build containing `a036977` or its verified successor on a physical iPhone and Android phone. Record build ID, hardware, OS, locale, date, tester, observed outcome and redacted evidence for each check. Use authorized test accounts and virtual credits. Keep incident injection and pause drills in staging.

| Check | Acceptance criteria | Status |
| --- | --- | --- |
| All eight games, both device families | No clipped timer, controls or results. Verify profile, dark and light mode, final ten seconds and reduced motion. | Pending |
| Two-account practice | Both human players see one stake deduction each, private moves until reveal and complementary results. The winner receives both virtual stakes once. | Pending |
| Connection interruption | Background and lock during a turn. Reconnect after a lost start response. Verify one match, server deadline and no duplicate debit. | Pending |
| Queue expiry and session changes | One refund. Logout and account switch reveal no prior balance or private match. | Pending |
| Staged pause | New joins show localized unavailability. Existing play, exit and refunds work. Retry never places a stake. | Pending |
| Release review | Record responsible product and engineering reviewers, incident recipient and approval for the exact practice build. Paid functionality requires separate legal and provider review. | Pending |

## Reproduce

Use the [local PostgreSQL prerequisites](README.md#phase-four-local-verification). Run `node scripts/frenzies-review/run.cjs --operations` with the same PATH and NODE_PATH as the earlier review. The process initializes a private PostgreSQL 17 cluster on a Unix socket. It loads the practice SQL through phase one, then the [operations migration](../../supabase/migrations/20270101011100_frenzies_practice_operations.sql). It fails on an invariant violation and removes the temporary cluster after shutdown.

The measurements below are from one burst through a ten-connection pool. Times include local pool wait. Each of eight games received 32 synthetic entrants. The test pairs them, polls four times each, resigns one seat per match and verifies both balances. It does not simulate full gameplay, mobile networks or sustained demand.

| Operation | Requests | Median ms | p95 ms | p99 ms |
| --- | ---: | ---: | ---: | ---: |
| Entry | 256 | 256.9 | 427.3 | 442.5 |
| State read | 1,024 | 30.8 | 87.0 | 103.9 |
| Settlement | 128 | 112.8 | 132.1 | 134.4 |
| Winner confirmation | 128 | 31.8 | 107.6 | 109.6 |

In a separate simulation the tournament fixture processed 256 presence changes and 512 vote submissions across eight instances. It counted 256 unique approvals. The simulation took 495 ms including registration. No push delivery or live presence service was exercised.

## Admission and recovery

These commands require the migration and a database operator. Client roles have no access. Default admission remains open. For an incident, record the game, build, time and reason. Inspect health before changing anything.

```sql
select * from frenzies_ops.health order by game;
```

To stop only new RPS computer entries and new human joins, use the following example. Substitute the exact game key returned by health. Recheck the returned row. A pause waits for any transaction already admitting players. Earlier matches can finish and queued players can cancel or expire. A rejected entry rolls back the transaction and returns PFR01. Updated clients show the existing localized practice-unavailable message. Retry reads state without resubmitting a stake.

```sql
update frenzies_ops.admission set paused=true where game='rps' returning *;
```

1. Check the deadline jobs in Supabase Cron. The arena uses frenzies_arena_deadlines, Koridò uses korido_demo_deadlines, Gòl Gòl uses gol_practice_deadlines and Ricochet uses ricochet_demo_deadlines. Expected intervals are 5, 5, 5 and 2 seconds respectively. Check the most recent success and any errors. Queue age is estimated from a 60-second waiting deadline.
2. If jobs stopped, investigate the cause before resuming them. The normal workers are practice_arena.sweep(), rivaj.sweep(), golgol.sweep() and lagoon.sweep(). The arena worker is shared with Load Lock Ship. Do not run it as a targeted repair for one game. Avoid manual balance edits. Verify overdue counts clear and each affected player receives only the expected movement.
3. Support should verify account ownership and bind the match and account UUIDs to the [read-only query](../../scripts/frenzies-review/support.sql) through an authorized operator. It returns game, phase, stake and expected net change in hundredths of a virtual credit. Unsettled outcomes have no expected net. If no row matches, check both identifiers and escalate without disclosing account information. Reconcile with the actual balance events before resolving a discrepancy. Never expose the opponent's private moves.
4. After recovery set paused=false for the affected key. Verify a new practice entry, cancellation, balance and normal settlement. For rollback, first resolve pauses, then execute the entire [rollback file](../../scripts/frenzies-review/rollback-operations.sql) in a single transaction. The script refuses to remove active pauses. It leaves game and balance tables intact. Reapply the migration before using controls again.

The drill copied a drained local database into a snapshot and restored a second database from that snapshot. It verified eight outstanding reservations, forced overdue queues in the fixture, ran each deadline worker twice and checked one full refund per player. It tested rollback refusal during a pause, removal, reinstall and balances. Hosted point-in-time restore, backup retention and recovery time remain unverified.

## Proposed release checks

| Signal | Proposed response |
| --- | --- |
| Duplicate settlement, mismatched balance, unauthorized read or reward issued twice | Pause affected entries immediately. Escalate to the database and product owners. |
| Any deadline more than 30 seconds overdue on two successive 15-second checks, or two missed job intervals | Operations checks the worker and queue. Pause if the backlog grows. |
| p95 state read over one second for five minutes, or new crash cluster | Halt rollout and have mobile and backend owners inspect traces by game and build. |

Thresholds are initial proposals. The view and samples supply database observations only. Assign named responders, connect external alerts, exercise them in staging and establish actual traffic baselines before launch. Confirm native background recovery and an independent hosted restore. Start with internal practice users, review one game at a time, and expand only after evidence review. Keep Live, tournament registration, rewards and purchases disabled pending their own approvals. No automatic rollout or paid control is included.
