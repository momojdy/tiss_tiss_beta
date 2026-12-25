# General order and product feedback

[0091 Consumer seller confirmation](../patches/0091-consumer-seller-answer-confirmation.patch) · [0092 Admin Account Studio](../patches/0092-admin-seller-questions-copy.patch) · [Connected run](../evidence/dec25-community/paired.tap) · [Shared receipt](../evidence/dec25-community/receipt.json)

## Integration

Consumer `3d391750f1d90db70de10ae52fbf565ed73b3248` and Admin `77e9f4648461ac62a7b2ee7f604466f1ece62add`. Apply 0091 after 0065. Keep 0075 in its [prepared series](GENERAL-ORDER-READBACK.md) for the full Business Space host. Admin already has the operational feedback queue. Apply only 0092 for the 17 new presentation fields. The [placement check](../evidence/dec25-community/preparation.log) also covers the previously prepared Consumer and Admin trees. No navigation, backend, role or financial changes.

The earlier seller candidate accepted an unrelated review UUID and reported success with no answer. 0091 checks the approved question on the current product and market page. It requires a single matching answer with the returned UUID, own flag, seller attribution and exact submitted text. A mismatch keeps the text and operation key. Repeating the same submission within the open product editor returned the original answer. The mounted negative cases include foreign authorship, verified-buyer attribution, changed text, duplicate rows and missing answers.

The server limits each page to 20 questions and embedded answers to the first 20 per question. A moved question or an answer outside that window stays unconfirmed. Agent 1, please review an exact scoped answer receipt and explicit seller intent for the existing RPC. The server can classify a caller as a verified buyer. Readback can detect that attribution after a write. It cannot constrain the server's write in advance. Agent 2 should preserve the pending operation key and avoid automatic resubmission. Closing the editor ends that retry scope.

## What ran

The mounted screens used Chromium with intercepted RPC requests to the same disposable PostgreSQL cluster. The runner uses Agent 4’s synthetic membership and permission boundary, authenticated SQL roles and a non-super-admin moderator with explicit grants. The fixture pins generated UUIDs only in this disposable database. The [original references](../evidence/dec24-evening-cross-role/general-records.json) and [new manifest](../evidence/dec25-community/general-records.json) match byte for byte. No operational data was copied. No external service, hosted CMS publication, payment provider or migration was used.

| Surface | Verified action | Authority and evidence |
| --- | --- | --- |
| General product and cart | Isolated SQL review and publication, distinct SKU prices, merchant stock, disabled fee edit, address, merchant-funded voucher and checkout retry. The platform voucher stays a separate draft. | Original Blue SKU, two at USD 27.00, plus USD 4.25 delivery less USD 3.00. One isolated Wallet debit for USD 55.25. Market-only changes preserve identity. |
| Business Space orders WTX-BUSINESS-GENERAL-V-f07d22d6147d | [Accept and dispatch](../evidence/dec25-community/merchant-dispatched.png) via the actual 0075 order component. Buyer, merchant and staff order RPCs agreed after each change. | The merchant acted as the owner of workspace 1710. The Buyer delivery confirmation used the SQL RPC. |
| Buyer WTX-GENERAL-C-88dca1277118 | [Review a delivered purchase](../evidence/dec25-community/buyer-verified.png), submit a question and reread the [approved reply](../evidence/dec25-community/buyer-approved.png). | The mounted purchase selector sent the same order and SKU. Pending review was hidden from a peer. The pending question was hidden from the seller. |
| Business Space product questions WTX-BUSINESS-GENERAL-V-6b6e081b6da9 | [Incorrect receipt](../evidence/dec25-community/seller-unconfirmed.png), same-operation retry, [one pending answer](../evidence/dec25-community/seller-pending.png). | wantiss_general_answer_question and wantiss_general_community. The Buyer saw no answer before approval. |
| Admin WTX-GENERAL-A-42a3202f5de0-10 | Staff order read and three decisions on the original review, question and [answer](../evidence/dec25-community/staff-answer.png). | general.orders.manage at view and general.customer_feedback.manage at manage. The SQL queue and decision were denied after grant removal. Restoring the fixture grant allowed the final decision. No reporter identity or order ID in the moderation queue. |
| Account Studio | [French](../evidence/dec25-community/seller-account-studio-fr.png) and [Simplified Chinese](../evidence/dec25-community/seller-account-studio-zh-CN.png) readback, editor controls and no publisher action. | SQL draft, publish and published read in five locales. English version 3 restored the version 1 payload. The mounted merchant consumed the English payload. Markers are synthetic. |

The [clean detached replay](../evidence/dec25-community/clean-replay.log) reproduced the five receipt and copy files byte for byte. The [CMS run](../evidence/dec25-community/cms.tap) had 14 passes and eight unrelated opt-in skips. The [earlier CMS targets](../evidence/dec25-community/prior-cms.tap) retained the same operator and supplier payloads. The [unmounted commerce regression](../evidence/dec25-community/prior-commerce.tap), [merchant scope and retry tests](../evidence/dec25-community/merchant/mounted.json), both typechecks and scoped seller lint passed. Consumer used installed Expo 58.1.4 against requested 58.1.5. Admin used 58.0.26.

## Reproduction

Provide clean detached copies at the revisions above with dependencies installed. Run the latest handover script from Consumer. Set HOME_CONSUMER_ROOT and TISS_ADMIN_ROOT to those copies, CHROMIUM to the executable, NODE_PATH to Playwright, WANTISS_NATIVE_PG_BIN to PostgreSQL 17.6 binaries, WANTISS_PG_CLIENT to pg and WANTISS_PGLITE_MODULE to PGlite. The [runner](replay-community.sh) checks revisions, builds the control before applying 0091 and uses dedicated scratch paths. It includes just the 0075 order component for the isolated module test. Production Auth and full application navigation remain untested.

```bash
scratch=$(mktemp -d)
export WANTISS_COMMUNITY_WEB="$scratch/web" WANTISS_COMMUNITY_OUTPUT="$scratch/results"
bash handover/agent-5/dec25/replay-community.sh
```

Agent 2 owns integration receipts. Agent 4 should repeat the connected run with actual isolated Auth and full routes on integrated revisions. Buyer checkout, delivery confirmation, native interaction and editorial approval remain outside the mounted evidence. No acceptance or release gate changed.

[0093 follow-up](CHECKOUT.md) now mounts the Buyer cart and delivery callbacks on the same records. The stock web confirmation remains blocked.
