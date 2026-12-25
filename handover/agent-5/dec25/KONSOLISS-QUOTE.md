# Konsoliss quote scope and confirmation

[Admin patch 0070](../patches/0070-admin-konsoliss-quote-receipt.patch) changes the existing Quotes and bookings module. The current Super Admin identity owns its read and open forms. The component cancels pending reads as the session changes. A failed read offers retry and clears stale records. Review checks the exact quote ID, expected status and version in the authoritative receipt and reloads the queue after an uncertain response. No new server permission, booking payment, refund, warehouse action or provider workflow is introduced.

Exact application bases were Admin `46a2e790cc6226cb95f8fe4f7de7aa6f6fed91c9` and Consumer `a078b3badf4528a5d8572101407072bdce4ff96c`. Admin main advanced to `207113a14a8bbc2b886e0b7e04e525ea1c7a2ba5` with README evidence only and passed the [exact-revision hosted workflow](https://github.com/momojdy/tiss-admin/actions/runs/51695205534). The fixture used the same tracked quote migrations in both repositories.

Buyer submission and Admin review read the same synthetic quote. PostgreSQL confirmed scope approval, the exact Buyer acknowledgement, duplicate submission and acknowledgement, and denial of foreign and revoked access. Stale quote versions were rejected. The test verified zero booking orders and financial events. The mounted Admin component used that same quote ID and actual isolated review receipt as response fixtures. The original component displayed success for a missing receipt. The corrected component displayed error and recovery for an unavailable read and a missing receipt, confirmed the matched receipt, and discarded it after a staff switch. The role change removed the view. The mounted test stops at review. [Native results](../evidence/dec25/konsoliss-postgres.tap) · [Mounted results](../evidence/dec25/konsoliss-mounted.json) · [Reviewed Admin quote](../evidence/dec25/konsoliss-quote-reviewed.png) · [Admin regressions](../evidence/dec25/konsoliss-regression.tap)

Konsoliss quote review is an existing Super Admin operation. This delivery has no Business Space mutation because the current quote contract authorizes the submitting Buyer and active Super Admin. Quote ID, scope, shipping obligations, status, audit notes and pricing are operational records. Loading, retry and receipt messages are presentation and use existing local text. Production quote and provider activation remain under their separate approvals.

## Reproduce

Use the same test dependency paths as [General and Stayz](GENERAL-AND-STAYZ.md#reproduce). Apply 0070 to an isolated Admin checkout and set `TISS_ADMIN_ROOT` to it. Point `WANTISS_KONSOLISS_QUOTE_FIXTURE` to a fresh local path.

```bash
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec25/konsoliss-quote-postgres.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$TISS_ADMIN_ROOT" "$KONSOLISS_WEB_EXPORT" konsoliss-quote
node handover/agent-5/dec25/konsoliss-quote-mounted.cjs "$KONSOLISS_WEB_EXPORT" "$WANTISS_KONSOLISS_QUOTE_FIXTURE" "$RESULTS"
```

Use the untouched Admin source for an earlier export and pass `--baseline` to reproduce the false success. Admin typecheck and all 12 targeted regressions passed on the candidate. Agent 2 retains application integration and records the resulting revision. The isolated source reservation is released.
