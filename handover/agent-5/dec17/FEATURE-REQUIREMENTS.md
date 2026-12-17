# Business Space feature requirements state guard

Consumer base `7d97910c5033d868054bf18bc2507a50954889a9`. Paired Admin `e545e51207ea32509a807032f5d0fa9b50faa001` was used as the integration reference. Application candidate 0009 changes only the Requirements card implementation in `BusinessSpaceShared.tsx`. The existing `FeaturePage` dispatch is `WTX-BUSINESS-DISPATCH-V-6455281809f2`. Existing declaration and document buttons are `WTX-BUSINESS-SPACE-V-012a21249bfa` and `WTX-BUSINESS-SPACE-V-5a4f6de6cee8`.

The feature requirements list loads under the current account, workspace, feature and data revision. A malformed result follows the ordinary read error path. Loading, failed and superseded reads suppress approval summaries and controls. A successfully loaded empty list retains the existing presentation. Closing the card before a file picker returns prevents the stale picker from starting a submission. The existing declaration, document paths and authority rules are retained for current valid reads.

Agent 1's read-only metadata confirmed that the selected hosted catalog lacks the legacy requirements RPCs and document bucket. Canonical Business application document submission, staff review and first-workspace approval remain separate source contracts. The new guard leaves those flows and the existing Goodies branch in place. Dedicated Stayz publication review is a separate adapter and acceptance gate. The patch carries no new CMS fields or migration. [Merchant authority receipt](../../agent-1/dec17/merchant/AUTHORITY.md)

Agent 2 controls application integration. Apply the [patch](../patches/0009-consumer-feature-requirements-read-guard.patch) to an isolated checkout at the pinned Consumer revision. Set `HOME_CONSUMER_ROOT` to that checkout and run:

```sh
node --test --test-isolation=none handover/agent-5/dec17/feature-requirements.test.cjs handover/agent-5/scripts/business-promotions-readiness.test.cjs
```

The nine source-level tests use synthetic responses and exercise the existing read parameters, loading, stale scope, empty, malformed and valid declarations, cancelled scope after a file picker, and scoped Promotions. Consumer TypeScript and configured lint passed. Hosted feature requirements submission remains gated on an approved contract and an isolated cross-role acceptance run. [Test receipt](../evidence/feature-requirements.log)
