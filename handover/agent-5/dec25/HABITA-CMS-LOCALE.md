# Habita homepage publication locale

[Consumer patch 0079](../patches/0079-consumer-habita-cms-locale.patch) and [Admin patch 0080](../patches/0080-admin-habita-cms-locale.patch) connect the existing Habita editor and homepage reader through the CMS storage locale. The Admin language selector shows `zh-Hans`, the app language tag. Drafts and publications use `zh-CN`, the locale accepted by the tracked CMS draft routine. Consumer reads the canonical publication first and uses a published `zh-Hans` reference when the canonical row is absent.

The editor loads and confirms each decision in the selected storage locale. A legacy reference can initialize an editable draft. The editor never offers the legacy record itself as a publishable draft. A failed locale read hides the previous copy and disables save and publish. When a draft or publication receipt cannot be confirmed on readback, staff must refresh before relying on it.

| Surface | Authority |
| --- | --- |
| Habita Consumer | The existing Habita homepage uses its published-content reader and the account’s existing language and currency. The correction covers `habita.home` copy and approved artwork references. |
| Habita Tiss Admin | The existing Customer Page Editor supplies the edit and publish permissions to Habita. The tracked CMS draft and publication RPCs validate those grants server-side. |
| Business Space and property records | The existing Habita restrictions remain in place. The packet changes no listing authority, property facts, inquiries, prices, merchant access or commercial activation. |

## Verification

Consumer base `503bba8cabd49f928dcde0f9a5fd35c734f15cbe`. Admin base `125c54b151617f8c47b25a40956e88ff898afde0`. Both patches are standalone and coexist with the General order work. Agent 2 retains application integration and Agent 4 retains the integrated-revision rerun.

- Disposable PGlite reproduced the original `zh-Hans` rejection, then verified `zh-CN` draft privacy, editor publish denial, public readback and restoration of the original copy as version 3. It used the tracked CMS routines. [SQL results](../evidence/dec25-habita-cms/cms.tap) · [Restored publication](../evidence/dec25-habita-cms/published.json)
- Chromium mounted the actual Admin editor with intercepted requests. It read the legacy reference, rejected a missing save receipt, saved to `zh-CN`, confirmed the exact published draft and disabled editing after a different locale failed to load. The fixture bridges the native publish alert to a browser confirmation. [Editor result](../evidence/dec25-habita-cms/mounted-admin.json) · [Editor capture](../evidence/dec25-habita-cms/habita-admin-published.png)
- Chromium mounted the existing Consumer data hook and read the same restored Chinese copy, English fallback fields and account currency. A separate run verified the legacy Chinese reference when the canonical row was absent. The fixture does not exercise native map or screen layout. [Canonical route](../evidence/dec25-habita-cms/mounted-consumer.json) · [Legacy fallback](../evidence/dec25-habita-cms/mounted-legacy.json)
- Both typechecks and the focused Habita source and Admin CMS regressions ran on the candidates. Consumer browser export used the installed Expo 58.1.4 fixture dependencies against the repo’s 58.1.5 pin. Admin used its pinned Expo 58.0.26. [Consumer checks](../evidence/dec25-habita-cms/consumer-focused.tap) · [Admin checks](../evidence/dec25-habita-cms/admin-focused.tap)

## Reproduce

Stage 0079 and 0080 in clean detached worktrees at the revisions above. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_PGLITE_MODULE`, `NODE_PATH`, `CHROMIUM` and scratch output paths. Keep browser traffic intercepted and use disposable content. Run from the Consumer repository root.

```bash
packet="$PWD/handover/agent-5"
export WANTISS_HABITA_CMS_READBACK="$RESULTS/published.json"
WANTISS_CMS_HABITA_LOCALE=1 node --test --test-isolation=none "$packet/dec17/cms-publication.test.cjs"
node "$packet/dec24/export-component-fixture.cjs" "$HOME_CONSUMER_ROOT" "$HABITA_CONSUMER_EXPORT" habita-cms-consumer
node "$packet/dec24/export-component-fixture.cjs" "$TISS_ADMIN_ROOT" "$HABITA_ADMIN_EXPORT" habita-cms-admin
for mode in consumer legacy; do
  node "$packet/dec25/habita-cms-mounted.cjs" "$HABITA_CONSUMER_EXPORT" "$WANTISS_HABITA_CMS_READBACK" "$RESULTS" "$mode"
done
node "$packet/dec25/habita-cms-mounted.cjs" "$HABITA_ADMIN_EXPORT" "$WANTISS_HABITA_CMS_READBACK" "$RESULTS" admin
```

The source reservation is released. Hosted publication continues to require separate authorization.
