# Business Space legacy Listings reads

Consumer patch base `e8500b9f307202630a4e6bf9632cf2fc8c11520f`. Tiss Admin integration reference `939ecc976a6557f869d0393e6d8f988409d72a52`. Patch 0014 changes `ListingsPanel` and the legacy read and display in `FeaturePage` in `BusinessSpaceMarketplaceScreens.tsx`.

| Existing census interaction | Scoped behavior |
| --- | --- |
| `WTX-BUSINESS-SPACE-V-44bb361ce741` feature refresh | A prior account, workspace, feature or revision cannot supply the current listing count or rows. A failed read receives the existing retry UI. |
| `WTX-BUSINESS-SPACE-V-cbffcdcb7c17` feature draft entry | An activated legacy feature waits for a successful current listing read before enabling its draft entry. The Stayz-specific management rule continues to apply to Stayz. |
| `WTX-BUSINESS-SPACE-V-9b869072f8f6-2` and `WTX-BUSINESS-SPACE-V-9b869072f8f6-4` listing filters | Confirmed empty and no matching status remain distinct from pending, failed or malformed reads. Counts and rows come from the current matched response. |

`A5-MERCHANT-LISTINGS-01` uses the existing vendor entry points and a synthetic Flyz draft. It verifies explicit workspace and feature filters, same-row rendering, old scope suppression, archived exclusion in the query and the dedicated Stayz and Goodies branches. The current hosted authority evidence still lacks `listings`, `create_draft`, `set_draft_stock` and `publish_listing`. The candidate keeps those established client call sites available where their contracts work. It adds no mutation, migration, merchant admission rule, CMS binding or route. [Agent 1 merchant authority](../../agent-1/dec17/merchant/AUTHORITY.md) · [Agent 2 standing interaction inventory](../../../docs/production-readiness/INTERACTION_INVENTORY.json)

Agent 2 owns controlled integration and the shared register. Agent 4 can replay the mounted Business Space Listings state against the integrated revision and run matching record verification when a generic source and writer are approved. The existing confirmed Goodies order and Stayz scope tests cover their respective feature paths.

## Reproduction

Use an isolated patched checkout at the recorded Consumer base with its locked dependencies installed. Run from the patched Consumer checkout. Set `Handover` to the absolute path of `handover/agent-5` on current Consumer main.

```bash
git apply --check --whitespace=error "$Handover/patches/0014-business-legacy-listings-read-scope.patch"
git apply "$Handover/patches/0014-business-legacy-listings-read-scope.patch"
HOME_CONSUMER_ROOT="$PWD" node --test --test-isolation=none \
  "$Handover/dec17/legacy-listings.test.cjs" \
  "$Handover/dec17/feature-requirements.test.cjs" \
  "$Handover/scripts/business-promotions-readiness.test.cjs" \
  tests/stayz-vendor-discovery-status.test.cjs tests/goodies-secondary-orders.test.cjs
./node_modules/.bin/tsc --noEmit
npm run lint
```

Twenty TAP assertions passed on synthetic responses and the existing source regressions. The configured lint command covers its existing Goodies files. TypeScript checks the patched Business Space file. [Execution log](../evidence/legacy-listings-scope.log)
