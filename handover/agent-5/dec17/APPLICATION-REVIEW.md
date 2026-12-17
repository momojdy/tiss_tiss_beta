# Admin Operations application review readiness

Consumer base `19ca0138ecdce00ec9ebf544c157947ec49b9bab`. Tiss Admin base `02b3a81d2c052211c1d9cd7f117d904e25028691`. [Patch 0011](../patches/0011-admin-application-review-readiness.patch) changes only the application and legacy document drawers in `ApplicationDrawers.tsx`. Existing inventory IDs are `WTX-ADMIN-DRAWERS-A-26a9d04b2eae` and `WTX-ADMIN-DRAWERS-A-5fa490e9d48d`.

- An unlinked application waits for its applicant-business lookup before presenting approval. A failed lookup offers Retry. An eligible existing owner workspace continues through the exact-ID linking flow. The server still checks all memberships and owns approval, first-workspace creation and document eligibility.
- The application drawer keys its reads to the staff account and application IDs. Its verified document count and required-document statuses come from that application’s canonical rows. A failed or foreign document read offers Retry and cannot confirm approval. A signed-document response from an earlier review session is discarded.
- The legacy document drawer sends signed-in staff to the application’s canonical document review. The existing private bucket, signed file read and document decision RPCs remain authoritative.

The fixture checks a failed business lookup and retry, eligible existing workspace linkage, out-of-scope documents, three verified documents after retry, stale signed URLs and dialogs, and access to the exact application from the legacy drawer. The original paired fixture already proved a reviewer can open the scoped file, verify the three issued documents and approve the exact first workspace. It remains the mounted reproduction path for the integration pair. [Existing paired approval proof](../../../docs/production-readiness/WP02_PAIRED_APPROVAL_VERIFICATION.json) · [Existing Admin Operations proof](../../../docs/production-readiness/WP02_ADMIN_OPERATIONS_VERIFICATION.json)

Agent 2 controls application integration. Apply the patch in an isolated Admin checkout. Set `TISS_ADMIN_ROOT` to the patched checkout and run the dedicated source fixture from Consumer:

```sh
node --test --test-isolation=none handover/agent-5/dec17/application-review-readiness.test.cjs
```

The full checkpoint passed 53 combined checks and both type checks. This source proof uses synthetic application and staff IDs. Production access and mutation policies remain those of the existing canonical backend. Mounted verification of this follow-up remains open. [Sanitized results](../evidence/application-review-readiness.log)
