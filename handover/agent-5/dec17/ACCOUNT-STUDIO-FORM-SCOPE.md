# Account Studio form scope

Consumer `ba76d4956fca9f72c1853d8c785e564f6aa48943`. Tiss Admin `f6396f78962bd7b9ffbb9d9d725b1c19032edba2`. Patch 0018 is limited to `src/features/admin/screens/content/AccountSurfaceCopyEditor.tsx`. Agent 2 owns application integration. Apply independently of the Wallet Activity registry pair.

The existing `dictionary.account.*` namespaces continue to use `wantiss_admin_save_cms_draft` and `wantiss_admin_publish_cms_version`, with separate server permissions. A dialog becomes stale on surface, language, account or load revision change. Draft save checks the edited field against the latest readable stage and merges other fields from that stage. Publishing checks the exact draft and live revision that were visible when the form opened. An in-flight write blocks duplicate submissions. Uncertain responses trigger a fresh read and require reopening the form.

`A5-CMS-FORM-01` covers scope changes, per-field conflict and merging, publish freshness, grant or account changes during preflight, duplicate submissions and uncertain write recovery. The preflight checks changes observed by the client. Concurrent changes after that read require a server transaction guarantee. Agent 1 and Agent 2 own any future shared lifecycle contract change. The candidate needs no migration. [Existing lifecycle functions](../../../supabase/migrations/20261024111421_wantiss_invite_cms_lifecycle_security.sql)

## Reproduction

Use isolated pinned checkouts with locked dependencies. Run from Consumer with `ADMIN` set to the Admin checkout.

```bash
candidate="$PWD/handover/agent-5/patches/0018-admin-account-studio-form-scope.patch"
git -C "$ADMIN" apply --check --whitespace=error "$candidate"
git -C "$ADMIN" apply "$candidate"
HOME_CONSUMER_ROOT="$PWD" TISS_ADMIN_ROOT="$ADMIN" \
  WANTISS_PGLITE_MODULE="$ADMIN/node_modules/@electric-sql/pglite" node --test --test-isolation=none \
  handover/agent-5/dec17/account-studio-scope.test.cjs \
  handover/agent-5/dec17/cms-locale-and-creator-editor.test.cjs \
  handover/agent-5/dec17/cms-publication.test.cjs \
  handover/agent-5/scripts/wallet-utility-copy.test.cjs \
  handover/agent-5/dec17/wallet-policy-editor.test.cjs \
  handover/agent-5/dec17/wallet-review-queue.test.cjs
npm --prefix "$ADMIN" run typecheck
```

The previous editor passed the distinct-field merge test and failed the other six focused cases. The candidate passed 37 total checks. The reused PostgreSQL suite exercises the existing versioned lifecycle and synthetic editorial grants in isolation. [Execution log](../evidence/account-studio-form-scope.log)
