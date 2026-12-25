# General product review and publication

[0085](../patches/0085-consumer-general-product-lifecycle-receipts.patch) checks the exact server result and calls wantiss_general_get_draft before confirming any Review action. A mismatch replaces the stale actions with a reload. Revision, ownership, listing identity, market eligibility, current role and stock remain operational. Only progress, retry and outcome labels are CMS candidates.

The isolated Consumer source was 260894b8b32319cde2a2e179d8bacfeb7058e437 with 0083 and 0084. Refreshed Consumer 9c5b9e5727a7b21c0b0e7265a2366b845d35d303 leaves this editor unchanged. Admin 567bc9d1ed6cb4b4eee171a445134afe874cf696 retains its own approval path. [Current application checks](../evidence/dec25-general-product-lifecycle/preparation.log)

| Business Space interaction on WTX-BUSINESS-GENERAL-V-6b6e081b6da9 | Server receipt and readback |
| --- | --- |
| WTX-BUSINESS-SPACE-V-c459f5dffb4c | wantiss_general_submit_product returns the submitted draft at the saved revision |
| WTX-BUSINESS-SPACE-V-59f0028f0371 | wantiss_general_reopen_approved returns the next draft revision |
| WTX-BUSINESS-SPACE-V-81a083174727 | wantiss_general_publish returns the listing UUID at the next revision |
| WTX-BUSINESS-SPACE-V-19ba96105a5a | wantiss_general_reopen_published returns the next revision, subject to existing active order checks |
| WTX-BUSINESS-SPACE-V-4e63f529a9d0 | wantiss_general_withdraw returns true and the exact withdrawn product at the next revision |

Disposable PostgreSQL exercised the existing merchant, reviewer and Buyer. Approval, return to draft, resubmission, publication, Buyer visibility, withdrawal, reopening and republication retained one product ID. The rehearsal rolled back before the original commerce flow. The active order then prevented reopening. Chromium replayed synthetic responses on the mounted merchant screen, including mismatched submission, stale publication, false withdrawal and a late receipt after revocation. Buyer and staff were exercised in SQL for this run. No live payment, product publication or entitlement change occurred.

[Native results](../evidence/dec25-general-product-lifecycle/native.tap) · [Browser baseline](../evidence/dec25-general-product-lifecycle/mounted-baseline.log) · [Candidate](../evidence/dec25-general-product-lifecycle/mounted.json) · [Screenshot](../evidence/dec25-general-product-lifecycle/general-product-published.png)

## Replay from Consumer root

Use a detached Consumer checkout in HOME_CONSUMER_ROOT with 0083 and 0084. The generator accepts only the original controls or the exact 0065 and 0074 combination. Set WANTISS_NATIVE_PG_BIN, WANTISS_PG_CLIENT, NODE_PATH, CHROMIUM, RESULTS and EXPORT_DIR for the existing isolated runner.

```bash
packet="$PWD/handover/agent-5"
python3 "$packet/dec25/prepare-product-review.py" "$HOME_CONSUMER_ROOT" > "$RESULTS/review.patch"
git -C "$HOME_CONSUMER_ROOT" apply --whitespace=error "$RESULTS/review.patch"
export WANTISS_GENERAL_LIFECYCLE_FIXTURE="$RESULTS/lifecycle-fixture.json"
node --test --test-name-pattern='follows one published SKU' "$packet/dec24/general-commerce-paired.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$EXPORT_DIR" general-selling-markets
node "$packet/dec25/general-product-lifecycle-mounted.cjs" "$EXPORT_DIR" "$WANTISS_GENERAL_LIFECYCLE_FIXTURE" "$RESULTS"
```

Export before 0085 and append --baseline to the browser command for the failure control. TypeScript and 15 focused tests passed. Scoped lint retained one existing JSX apostrophe warning. The export used Expo 58.1.4 against the 58.1.5 pin. Agent 2 retains integration and Agent 4 retains integrated verification.
