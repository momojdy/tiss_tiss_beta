# Gatherz organizer profile and local reports

Consumer `ce7eaf3a130b68dc85f1a4c36cc2b34e83a3f482`, Tiss Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. [Consumer patch 0049](../patches/0049-consumer-gatherz-organizer-read-and-report.patch) is scoped to `GatherzOrganizerScreen.tsx`. No Admin patch or migration. Agent 2 controls source integration.

The unpatched Buyer opened the existing report form with a `host` target. The form rejected it because its established type is `organizer`. The patch uses that type and the exact name returned by the current organizer read. Pending and failed reads, a prior organizer's response and a prior repository's response cannot expose old events or the Follow and Report actions. The existing Retry control and confirmed empty event list remain usable. The report form continues to save into the in-memory Gatherz demo context. No staff queue receives the report.

| Consumer interaction | Business Space counterpart | Tiss Admin, CMS and backend |
| --- | --- | --- |
| Organizer profile `WTX-GATHERZ-C-3fa1d2d05573` and event link `WTX-GATHERZ-C-0f7d507984e7` | The existing Gatherz/Eventiss Create an event wizard collects event, tier and admission inputs through the generic legacy listing path. The review found no approved organizer profile, publication status or shared event identity for this flow. | The demo repository matches exact organizer names and event IDs such as `e1` and `e3`. A live projection needs an approved organizer identity and workspace ownership. Profile descriptions and state labels are presentation. Organizer IDs, event status, ticket capacity and admission policy are operational. |
| Follow `WTX-GATHERZ-C-e0553dd2f35c` and organizer report `WTX-GATHERZ-C-e0553dd2f35c-2` | The current demo has no verified merchant report response queue, reply authority or organizer account mapping. | Favorites and organizer reports use the in-memory community context. CMS can manage labels and explanations through approved copy coverage. A production report needs an exact target, private intake, reviewer grant and audit trail under the approved moderation workflow. |
| Ticket and organizer operations | Authorization is needed for publishing, inventory, cancellation, ticket transfer, refunds and role-based check-in. The form defaults and local ticket behaviors are prototype evidence. | No applicable named Gatherz/Eventiss relations, routines or Storage buckets matched the [read-only catalog probe](gatherz-hosted-contract.sql). This targeted probe cannot establish whether a shared authority exists under another name. [Catalog result](../evidence/gatherz-organizer/hosted-contract.json) |

Agent 1 and the founder need to designate whether the approved workspace is the organizer or can delegate organizing to another identity. Workspace ownership scopes publication and reports to an existing business identity. Delegation requires explicit assignment, revocation and ownership transfer. For moderation, confirm who may see and decide organizer reports and whether the existing review module is the intended intake. Reuse the existing financial and staff authorities wherever approved. [Existing decisions register](../../../docs/production-readiness/BUSINESS_RULES_REGISTER.md)

## Reproduce

Use the [offline Consumer export instructions](STAYZ-MOUNTED-CROSS-ROLE.md) for the Consumer revision above, with the fixture publishable key. Export the clean checkout and then a detached checkout with patch 0049 applied. Set `HOME_CONSUMER_ROOT` to the patched checkout. In the delivery checkout run the focused test and the same browser script against each export.

```bash
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec21/gatherz-organizer-state.test.cjs
CHROMIUM=/usr/bin/chromium node handover/agent-5/dec21/gatherz-organizer-mounted.cjs "$WANTISS_CONSUMER_EXPORT" "$WANTISS_GATHERZ_OUTPUT"
(cd "$HOME_CONSUMER_ROOT" && ./node_modules/.bin/tsc --noEmit && ./node_modules/.bin/eslint src/screens/Gatherz/GatherzOrganizerScreen.tsx)
```

`A5-GATHERZ-ORG-01` checks the exact target and event subset, previous organizer and repository responses, loading, retry, empty and blank routes. `A5-GATHERZ-ORG-02` uses the existing Skyline Collective and Riverside Events demos. It follows both organizers, submits one local report per organizer and sees both in Favorites. No external report or merchant write occurred. Mounted installed builds and live merchant and staff workflow acceptance remain open.

[Baseline failure](../evidence/gatherz-organizer/before.log) · [State regression TAP](../evidence/gatherz-organizer/state.tap) · [Mounted results](../evidence/gatherz-organizer/organizer-mounted.json) · [Local report confirmation](../evidence/gatherz-organizer/report-1.png)
