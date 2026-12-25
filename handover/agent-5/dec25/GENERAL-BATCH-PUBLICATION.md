# General batch publication receipts

[Consumer patch 0084](../patches/0084-consumer-general-batch-publication-receipts.patch) verifies each product in the existing Business Space Batch publish control. A success count requires the server’s product UUID and a fresh draft confirming the same product, published status, expected revision, primary country and exact selected countries. Unconfirmed products remain in the review selection. A new workspace, account or role closes the old batch and prevents any remaining publication request.

Consumer base `b1f9e6a95a19582727674796b64560dbce0da01b` with [0083](GENERAL-SELLING-MARKETS.md) staged ahead of 0084. Admin reference `125c54b151617f8c47b25a40956e88ff898afde0`. Both patches apply in sequence on clean Consumer and after the prepared unblocked series. [Apply results](../evidence/dec25-general-batch-receipts/preparation.log)

| Pillar | Authority |
| --- | --- |
| Business Space | The existing General Products screen and `WTX-BUSINESS-SPACE-V-d16fd832a5c0` Batch publish control use `wantiss_general_publish_to_markets` once per selected, reviewed draft. `WTX-BUSINESS-SPACE-V-19f58e8ffe59` checks the saved draft. `WTX-BUSINESS-SPACE-V-93d149443aab` confirms the batch. The existing owner or admin grant and each draft revision remain authoritative. |
| Admin and Buyer | Existing staff moderation and eligible market publication stay in force. Buyer discovery reads the single canonical product and shared media and SKU inventory. No separate listing is created for an additional country. |
| Supabase and CMS | The existing transaction requires the primary country and preserves review, availability and media rules. Static progress and retry wording is presentation. Selected market IDs, listing identity, stock, prices and eligibility stay operational. |

The disposable PostgreSQL rehearsal published the approved draft to the two selected countries, read the exact listing UUID and verified the same UUID on the idempotent replay. It denied an unrelated merchant and rejected a selection missing the primary country. The rehearsal rolled back before the existing General commerce fixture replayed. [Isolated results](../evidence/dec25-general-batch-receipts/native.tap) · [Synthetic publication](../evidence/dec25-general-batch-receipts/batch-fixture.json)

Chromium reproduced a false success with no receipt on the baseline. It then verified a partial batch, a wrong market readback, successful retry and cancellation of remaining writes after a role change. The Browser exercise reuses the recorded approved draft and adds synthetic rows only to test batch behavior. [Baseline](../evidence/dec25-general-batch-receipts/mounted-baseline.log) · [Mounted result](../evidence/dec25-general-batch-receipts/mounted.json) · [Partial result capture](../evidence/dec25-general-batch-receipts/general-batch-partial.png)

Consumer TypeScript and all 15 focused assertions passed. Scoped lint retained the existing JSX apostrophe warning. The Browser export used Expo 58.1.4 against Consumer’s 58.1.5 pin. [TypeScript and lint](../evidence/dec25-general-batch-receipts/static.log) · [Focused tests](../evidence/dec25-general-batch-receipts/focused.tap)

## Reproduce

Stage 0083 and 0084 in a detached Consumer checkout. Run from the Consumer root and set `HOME_CONSUMER_ROOT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT`, `NODE_PATH`, `CHROMIUM` and scratch output paths. Keep the tests isolated from hosted services.

```bash
packet="$PWD/handover/agent-5"
export WANTISS_GENERAL_BATCH_RECEIPT_FIXTURE="$RESULTS/batch-fixture.json"
node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$BATCH_EXPORT" general-selling-markets
node "$packet/dec25/general-batch-publication-mounted.cjs" "$BATCH_EXPORT" "$WANTISS_GENERAL_BATCH_RECEIPT_FIXTURE" "$RESULTS"
```

To reproduce earlier behavior, export the source with 0083 alone and append `--baseline`. Agent 2 retains application integration. Agent 4 retains the integrated and native reruns. The scoped reservation is released.
