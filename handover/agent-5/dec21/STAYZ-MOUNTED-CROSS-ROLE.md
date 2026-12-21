# Mounted Stayz publication and withdrawal

Consumer `518b9193a2061a8d9aafc532e6bb13fb84146c62`, Tiss Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. This evidence follows the integrated 0028 and 0029 changes. No application patch or migration is needed for this checkpoint.

`A5-STAYZ-MOUNT-01` reuses Agent 4's nine existing synthetic property IDs and Agent 1's tracked workspace and review migrations in a disposable PostgreSQL database. Three Chromium sessions mount the real Consumer and Admin applications with synthetic Auth. The Buyer transport projects the isolated discovery response into the `stayz_listings_view` shape used by the direct results and detail screens. Merchant and Admin RPCs execute as separate PostgreSQL actors. The minimal core fixture returns `fields.name`. The merchant transport supplies `fields.title` to match the read-only inspection of deployed `stayz_merchant_property`. The tracked workspace adapter forwards those fields with the property's version. Browser requests outside the fixture are blocked.

| Pillar | Operation and census ID | Authority and result |
| --- | --- | --- |
| Consumer | Results property card `WTX-STAYZ-C-77777eb51410` and navigation `WTX-STAYZ-C-517ee88f460d-2` | The released HT market returns published properties. Buyer opens `10500000-0000-4000-8000-000000000001`. The refreshed list falls from three to two after withdrawal. |
| Business Space | Stayz workspace and listings `WTX-BUSINESS-SPACE-V-44bb361ce741` and `WTX-BUSINESS-SPACE-V-9b869072f8f6-2` | The merchant-owned property appears in the nine-row workspace via `wantiss_stayz_merchant_discovery_status_v1`. It becomes paused and reopens by exact ID in `wantiss_stayz_vendor_workspace_v1` with its original title. |
| Tiss Admin | Stays Properties and decision controls `WTX-STAYZ-A-b57683f750f4-2` through `-7` | The reviewer with `ecosystem:edit` and `content.publish:manage` sees the verified HT property, confirms withdrawal through `wantiss_stayz_review_decision_v1` and reads the same property back as paused. The browser issues one isolated mutation. |
| CMS | Existing Stayz presentation boundary | Labels and state explanations are presentation. Property title, price, verified market and publication state come from property and review records. A withdrawal requires no CMS publication. |

The reused native test reconciles all nine states and denies a foreign merchant, a Buyer invoking the staff queue, and anonymous discovery. This mounted run covers published-to-paused withdrawal and reopening for edits. Mounted resubmission, archive, revoked staff access, native devices and hosted acceptance remain open. Read-only hosted metadata confirms the core merchant reader exists. The five versioned workspace, merchant discovery, staff review and Buyer discovery signatures checked here were absent. Agent 1 and Agent 2 own dependency and rollout decisions. Agent 4 can rerun the installed walkthrough on an approved build and isolated target.

## Reproduce

Use Node 24, Chromium and PostgreSQL 17.6 with the `pg` client package. Check out the pinned revisions in detached directories and install locked app dependencies. Install Playwright 1.62.1 in the delivery checkout with `npm install --no-save --package-lock=false --no-audit --no-fund playwright@1.62.1`. Admin's native package omits browser peers, so run `npm install --no-save --package-lock=false --no-audit --no-fund react-dom@19.3.1 react-native-web@0.21.4` in the isolated Admin checkout. These commands add local test dependencies.

Set local paths for `WANTISS_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_CONSUMER_EXPORT`, `WANTISS_ADMIN_EXPORT`, `WANTISS_NATIVE_PG_BIN`, `WANTISS_PG_CLIENT` and `WANTISS_STAYZ_OUTPUT`. Optional `CHROMIUM` defaults to `/usr/bin/chromium`. Run from the delivery checkout.

```bash
export EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 EXPO_NO_DOTENV=1 CI=1
export EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co
export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_offline_verification_only
(cd "$WANTISS_CONSUMER_ROOT" && ./node_modules/.bin/expo export --platform web --max-workers 2 --output-dir "$WANTISS_CONSUMER_EXPORT")
(cd "$TISS_ADMIN_ROOT" && ./node_modules/.bin/expo export --platform web --max-workers 2 --output-dir "$WANTISS_ADMIN_EXPORT")
node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec21/stayz-cross-role-mounted.test.cjs
(cd "$WANTISS_CONSUMER_ROOT" && node --test --test-isolation=none tests/stayz-vendor-discovery-status.test.cjs tests/stayz-buyer-discovery.test.cjs tests/goodies-workspace.test.cjs)
(cd "$TISS_ADMIN_ROOT" && node --test --test-isolation=none tests/stayz-country-review.test.cjs)
(cd handover/agent-5 && sha256sum -c SHA256SUMS)
```

[Mounted and native TAP](../evidence/stayz-mounted/mounted.tap) · [Exact ID result](../evidence/stayz-mounted/stayz-mounted-results.json) · [Consumer regressions](../evidence/stayz-mounted/consumer.tap) · [Admin regressions](../evidence/stayz-mounted/admin.tap) · [Read-only catalog probe](stayz-hosted-contract.sql) · [Catalog results](../evidence/stayz-mounted/hosted-contract.json)

[Buyer detail](../evidence/stayz-mounted/buyer-property.png) · [Merchant listing](../evidence/stayz-mounted/merchant-property.png) · [Admin withdrawal](../evidence/stayz-mounted/admin-property-withdrawal.png) · [Merchant editor](../evidence/stayz-mounted/merchant-editor-property.png)
