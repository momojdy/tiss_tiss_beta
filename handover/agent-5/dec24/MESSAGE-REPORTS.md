# Operations message reports

Tiss Admin `e4959c62a76e1fd6b3f8071be0deb80500db98c7`, Consumer `a4206cb9d43e15d03bd8f23c8f4b66d673051239`. [Admin patch 0053](../patches/0053-admin-message-reports-staff-scope.patch) fixes a queue page carrying over to the next account. A lost view grant unmounts the queue. A genuinely fresh staff queue does not inherit a pending update, status error or saved page. Refresh and retry show only a result from the current request.

## Same report across roles

| Surface | Operation and canonical boundary |
| --- | --- |
| Consumer conversation and Business Space Messages | `reportMessageToSupport` calls `wantiss_report_chat_message` with the conversation and message UUID. The invoker checks visible incoming messages and returns the stable support reference. Consumer and merchant receipts remain owner-scoped. The conversation fixture uses a vendor workspace member alongside the Buyer. |
| Tiss Admin Operations → Message reports | Selecting the exact report subject uses `settings_support_requests` with `operations:view`. The UI selects ID, public support reference, reported detail, status and creation time. It does not request the reporter’s account ID or email. The Operations permission also authorizes reading the broader Support table at the server. The queue cannot promise table-level reporter anonymization to authorized Operations staff under the existing Support grant. |
| Status review | `operations:edit` is checked by the server and rechecked by the client at action time. The update can change only `status`, scoped to exact ID, subject and expected previous status. The current screen checks the returned ID and status before refreshing. The queue records review of allegations and does not mutate messages or sanction accounts. |
| CMS | The status token, permissions, report ownership, private media and reported text are operational. `operationalCopy.ts` supplies staff locale copy for queue loading, unavailable, empty, retry and decision prompts. A localized status pill label is an outstanding presentation item. |

The tracked generic Support table uses owner-scoped submission and subject filtering. A distinct, immutable report origin would need a reviewed backend contract with Agent 1 before the queue can rely on it as provenance. There is no new intake, broader staff visibility or schema change in this patch.

## Verification

The expanded existing screen regression reproduces the page-two account carry-over on baseline. The patch passes paging, recovery from read and write failures, exact status receipts, a read-only staff switch, access revocation and a delayed stale response after access returns. [Baseline assertion](../evidence/dec24-reconciliation/message-reports-baseline.log) · [Admin TAP](../evidence/dec24-reconciliation/admin.tap)

The [PostgreSQL test](message-reports-postgres.test.cjs) reuses Agent 1’s socket-only synthetic chat fixture and applies the actual tracked Support table, authenticated owner policies and Operations staff rules from `20261012172018`, `20261029154939` and `20261117155800`. It uses the tracked report RPC from `20261221153640` and the same chat lineage used in Agent 1’s December 24 runner. Buyer and merchant produced one separate receipt each. The test confirms owner readback, a stable tie-ordered page boundary, media-path exclusion, read-only and unrelated staff denial, stale status rejection, status-only write grants, revoked permissions and inactive staff. [Sanitized result](../evidence/dec24-reconciliation/message-reports-postgres.tap)

Set `WANTISS_NATIVE_PG_BIN` to the PostgreSQL 17.6 binary directory and `WANTISS_PG_CLIENT` to the installed `pg` package. Run from Consumer root.

```bash
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec24/message-reports-postgres.test.cjs
(cd "$TISS_ADMIN_ROOT" && node --test --test-isolation=none tests/message-reports.test.cjs)
```

Mounted Admin report actions and hosted acceptance still require independent evidence. No hosted rows were queried or changed.
