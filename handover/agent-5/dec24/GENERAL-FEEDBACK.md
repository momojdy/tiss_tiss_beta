# General Customer Feedback decisions

[Admin patch 0064](../patches/0064-admin-general-feedback-receipts.patch) targets Admin `a46015c19e766df0032fc39fedf4541f18a809d9` and uses Consumer contract source `a5dc1c21be7a49eb65343fcd1809f442200d82e5`. Agent 5 scope is the Customer Feedback portion of `GeneralCommerceAdmin.tsx` and the new `GeneralFeedbackQueue.tsx`. Agent 2 owns application integration. No migration reservation.

The original Admin showed “Saved” after a `false` moderation receipt. The queue now requires an exact `true` for the visible decision, refreshes after an unconfirmed outcome, and invalidates the old form before a further submission. It treats an invalid or failed read as retryable and distinguishes it from a confirmed empty queue. Switching staff or losing the required grant invalidates open forms and late reads. A refresh after a decision starts at the first page because the item count may have changed.

| Pillar | Existing authority and checked boundary |
| --- | --- |
| Consumer | General Community overlay `WTX-GENERAL-C-88dca1277118`. The existing question and verified review RPCs create pending records on the exact product, SKU and paid delivered order. The author can see their pending records. Other eligible buyers see only approved eligible content. The synthetic fixture uses product `id(21)`, SKU `id(31)` and order `id(41)`. |
| Business Space | The same tracked `wantiss_general_answer_question` recognizes an eligible merchant as `seller` for an approved question on its product. The merchant can see its own pending or rejected answer through `wantiss_general_community`. The paired Business Space delivery adds a staff-scoped product Q&A panel for the published listing. |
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

Agent 2 integrated Admin patch 0064 at `9b7dbb5e3c030ea41f25763cf0ab533184c9b06a`. Current source and CI are recorded in the [evening integration checkpoint](EVENING-INTEGRATION.md). Consumer patch 0065 still awaits application integration. WP-15, WP-16 and WP-33 acceptance remain open for their wider scope.

## Business Space seller answers

[Consumer patch 0065](../patches/0065-consumer-general-merchant-questions.patch) targets Consumer `4f97ee6b6ab2052bd0a1312866e18968e6d9ec8e` and adds a panel to the existing published product editor. It uses the product's canonical UUID and selected listing markets. Owner and admin access follows the existing merchant workspace and server rules. A seller can respond to approved questions, review their pending or rejected answers, and see the public answers on that same product. The panel does not expose buyer identity. On an uncertain response, a retry of the same question and answer uses the same operation ID within the open product editor. A late confirmation from the previous market cannot change the current view.

Scope is the published product mount in `GeneralProductsWorkspace.tsx` and the new `GeneralProductQuestions.tsx`. The existing Products entry and editor remain the access path. Agent 2 owns integration. No migration is needed. Customer wording, publication eligibility, seller labeling and the content states use the existing General contracts. Local presentation copy and its future editor coverage are recorded in the CMS delta.

Run the native test above using a new output path for the public-safe fixture JSON. It exercises approval and rejection and verifies the same seller answer UUID from the owning merchant's pending read through staff approval to Buyer readback. With 0065 applied, export and mount the merchant component using the documented checkout and binaries.

```bash
node handover/agent-5/dec24/export-component-fixture.cjs "$CONSUMER_CANDIDATE" "$MERCHANT_QUESTIONS_EXPORT" general-merchant-questions
node handover/agent-5/dec24/general-merchant-questions-mounted.cjs "$MERCHANT_QUESTIONS_EXPORT" "$FEEDBACK_FIXTURE_JSON" "$FEEDBACK_EVIDENCE"
```

The Chrome fixture verifies a failed read, retries with the same operation ID, reads the synthetic merchant's pending answer, switches markets while a receipt is held, and excludes an ineligible workspace role. The browser uses isolated synthetic response records. The normal editor mount type-checks. Installed-device and hosted verification remain open. [Browser results](../evidence/general-merchant-questions/mounted.json) · [Pending seller answer](../evidence/general-merchant-questions/seller-answer-pending.png) · [Cross-role database results](../evidence/general-merchant-questions/postgres.tap)

The panel uses the current per-question answer limit of 20. The exact pending answer readback was verified within that window. The new component passed lint. The existing published-product editor retains one pre-existing unescaped-apostrophe warning outside the changed lines.
