# General Customer Feedback decisions

[Admin patch 0064](../patches/0064-admin-general-feedback-receipts.patch) targets Admin `a46015c19e766df0032fc39fedf4541f18a809d9` and uses Consumer contract source `a5dc1c21be7a49eb65343fcd1809f442200d82e5`. Agent 5 scope is the Customer Feedback portion of `GeneralCommerceAdmin.tsx` and the new `GeneralFeedbackQueue.tsx`. Agent 2 owns application integration. No migration reservation.

The original Admin showed “Saved” after a `false` moderation receipt. The queue now requires an exact `true` for the visible decision, refreshes after an unconfirmed outcome, and invalidates the old form before a further submission. It treats an invalid or failed read as retryable and distinguishes it from a confirmed empty queue. Switching staff or losing the required grant invalidates open forms and late reads. A refresh after a decision starts at the first page because the item count may have changed.

| Pillar | Existing authority and checked boundary |
| --- | --- |
| Consumer | General Community overlay `WTX-GENERAL-C-88dca1277118`. The existing question and verified review RPCs create pending records on the exact product, SKU and paid delivered order. The author can see their pending records. Other eligible buyers see only approved eligible content. The synthetic fixture uses product `id(21)`, SKU `id(31)` and order `id(41)`. |
| Business Space | The same tracked `wantiss_general_answer_question` recognizes an eligible merchant as `seller` for an approved question on its product. The merchant can see its own pending or rejected answer through `wantiss_general_community`. A dedicated product Q&A panel in Business Space remains open. |
| Tiss Admin | Existing commerce controls `WTX-GENERAL-A-42a3202f5de0-10` and `WTX-GENERAL-A-42a3202f5de0-11` represent approval and rejection. `wantiss_general_feedback_queue` and `wantiss_general_feedback_decide` require active `general.customer_feedback.manage:manage`. Server checks prevent same-business moderation, require a reason, and only update pending rows. The queue omits author and order identifiers. |
| CMS | UI labels and state explanations are presentation copy. Review and answer text, rating and order eligibility, staff permission and moderation decisions use the existing General contracts. The new Admin status messages use local English labels. |

## Reproduce

Use Consumer main with these handover files and Agent 1’s local PostgreSQL runner. Set `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` for the native test and `CHROMIUM` with Playwright resolvable for browser replay. The database fixture uses synthetic catalogue eligibility and tracked General feedback, account and staff permission routines. The exported queue rows stay synthetic and the browser transport only serves those rows and explicit test responses.

```bash
export WANTISS_FEEDBACK_RECORDS="$FEEDBACK_FIXTURE_JSON"
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/general-feedback-postgres.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$ADMIN_BASELINE" "$ADMIN_BASELINE_EXPORT" general-feedback
node handover/agent-5/dec24/export-component-fixture.cjs "$ADMIN_CANDIDATE" "$ADMIN_CANDIDATE_EXPORT" general-feedback
node handover/agent-5/dec24/general-feedback-mounted.cjs "$ADMIN_BASELINE_EXPORT" "$ADMIN_CANDIDATE_EXPORT" "$FEEDBACK_FIXTURE_JSON" "$FEEDBACK_EVIDENCE"
```

Admin TypeScript, scoped lint and 21 focused Admin assertions passed. Consumer passed 30 related assertions. Native PostgreSQL verified pending and public readback, seller identity, approval and rejection, foreign and revoked access denial, 50+1 paging, audit fields and one committed concurrent decision. Mounted Chromium reproduced the false success on the baseline and passed malformed and successful reads, paging, exact confirmation, revoked form and late staff response checks. [Browser results](../evidence/general-feedback/mounted.json) · [Synthetic review](../evidence/general-feedback/remaining-synthetic-review.png) · [Database results](../evidence/general-feedback/postgres.tap) · [Sanitized versions and checks](../evidence/general-feedback/checks.log)

Agent 2’s acknowledgment, source integration and integrated-revision verification are pending. WP-15, WP-16 and WP-33 acceptance remain open for their wider scope.
