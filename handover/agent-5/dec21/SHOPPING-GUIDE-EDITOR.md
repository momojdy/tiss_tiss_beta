# Shopping Guide session and version confirmation

Consumer `e3dc849b3d4590b22994e90f8121510ffb13946e`, Admin `fe9031bdcd2a560de3b60567b2a7e30c1c4908af`. [Admin patch 0045](../patches/0045-admin-shopping-guide-session-and-version.patch) changes only the existing editor.

Agent 2 integrated the editor on Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. The recorded integration passed 23 paired cases, two Admin Guide checks, six Consumer Guide checks and Admin TypeScript. [Admin integration receipt](https://github.com/momojdy/tiss-admin/blob/9c6d29b0f0e99dce6ff933faf2847df340887a2a/README_PRODUCTION_READINESS.md#L3)

| Consumer and stable surface | Business Space | Tiss Admin and CMS | Supabase and permissions |
| --- | --- | --- | --- |
| Read Shopping Guide while searching, linked from `WTX-GENERAL-SEARCH-C-f77a669ad762` | Merchant catalogue supplies the eligible live products that can be shown as examples. Merchant product and media go through their existing workflows. | Edit or publish each language from `WTX-CONTENT-HOME-A-c0e26ce397b4`. The editor now hides a previous session's draft and verifies both the staged and public versions before a write. | `wantiss.shopping_guide` uses the established CMS draft, publish and public read-back functions. Server authority remains the current Content grant and publish permission. Chinese persists as `zh-CN`, with `zh-Hans` as the UI choice. |

The Admin editor confirms the staff identity and current permission, then compares its loaded versions to a fresh read for the selected language. A changed row ID, version, status or guide field requires reloading. A switch of staff account, locale or panel discards the stale view. Current draft and public content both participate in the preflight. Exact draft and publication read-back still govern success. The preflight reduces stale writes. A server-atomic compare-and-swap guarantee would require a separately approved CMS contract.

The four `A5-SHOPPING-GUIDE` cases check normal save and publication, a competing edit to the same draft ID, a concurrent publication, permission loss and a changed staff session. The disposable CMS suite saves complete guide payloads for all five supported locales, confirms that drafts are hidden, then confirms a publication rollback restores the exact previous public payload. All entries are synthetic. Guide copy does not control live product media, pricing, stock or personalized search data. Mounted visual parity, authored text and hosted CMS acceptance remain open.

Use detached checkouts at the revisions above. From the handover checkout set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT` and `WANTISS_PGLITE_MODULE`. Agent 2 controls application integration. This batch touches only `ShoppingGuideEditor.tsx` in Admin. There is no migration reservation.

```bash
a5="$PWD/handover/agent-5"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5/patches/0045-admin-shopping-guide-session-and-version.patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5/patches/0045-admin-shopping-guide-session-and-version.patch"
node --test --test-isolation=none --test-reporter=tap \
  "$a5/dec21/shopping-guide-scope.test.cjs" "$a5/dec17/cms-publication.test.cjs"
(cd "$TISS_ADMIN_ROOT" && node --test tests/shopping-guide.test.cjs && npm run typecheck)
(cd "$HOME_CONSUMER_ROOT" && node --test tests/shopping-guide.test.cjs)
```

Use the [Admin Home parity runner](../scripts/admin-home-parity.sh) with the same paired roots. [Sanitized verification](../evidence/dec21-shopping-guide-and-stayz.log)
