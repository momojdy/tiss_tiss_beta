# Feature Color Palette write recovery

Consumer base `e18a0fd5e9e201ca7375c1a5d8e30ca9fee452e1`. Admin base `7d3378aa4db2f1776c2aa28f3228096a0d3b06dc`. [Patch 0021](../patches/0021-admin-feature-palette-write-recovery.patch) applies cleanly to the exact Admin base. Agent 5 scope is `src/features/admin/screens/content/FeaturePaletteEditor.tsx`. No migration reservation.

The previous editor could retry a save after the write succeeded and its readback failed. A successful publish response could also display success while the public read still showed the prior version. The editor now requires a fresh read after an uncertain response. It retains unconfirmed working colors. If the reload finds a distinct saved draft, the editor can load it or return to the published palette. Published success requires a readback of the requested version. A newer readback reports the newer publication. Save and publish recheck the active staff account and grants before invoking the RPC.

| Pillar | Existing path and authority |
| --- | --- |
| Consumer | The published palette supplies messaging indicators, unread and blinking notification colors, and Quick Menu backgrounds and opacity at the existing feature-origin call sites. Protected appearance preferences stay user-controlled. |
| Business Space | Uses the same published values for the supported merchant feature origins, with the current mixed-origin and missing-value fallbacks. |
| Admin | Content Studio → Feature Color Palette. Existing interaction IDs `WTX-CONTENT-A-280cae15ebfc` (reload), `WTX-CONTENT-A-280cae15ebfc-8` (save), `WTX-CONTENT-A-280cae15ebfc-9` (publish) and preview overlay `WTX-CONTENT-A-befcd014ce84` identify the audited surface. The new Load saved draft action needs a census ID after integration. |
| CMS and Supabase | `wantiss.feature-palettes` uses the fixed `en` locale for a language-independent palette. Existing management and publication grants, author ownership, optimistic base version and publication history stay with `20261209060000_wantiss_feature_palettes.sql`. Colors and opacity are presentation fields. |

Run these from the repository that contains this handover, with dependencies installed in the two detached checkouts:

```sh
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$PWD/handover/agent-5/patches/0021-admin-feature-palette-write-recovery.patch"
git -C "$TISS_ADMIN_ROOT" apply "$PWD/handover/agent-5/patches/0021-admin-feature-palette-write-recovery.patch"
TISS_ADMIN_ROOT="$TISS_ADMIN_ROOT" node --test --test-isolation=none handover/agent-5/dec17/feature-palette-recovery.test.cjs
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" node tests/backend/feature-palettes.cjs)
(cd "$HOME_CONSUMER_ROOT" && ./node_modules/.bin/tsc --noEmit && node --test --test-isolation=none tests/feature-palettes.test.cjs)
a5_parity_script="$PWD/handover/agent-5/scripts/admin-home-parity.sh"
(cd "$TISS_ADMIN_ROOT" && HOME_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" bash "$a5_parity_script")
```

Synthetic editor scenarios use one draft/publication sequence for lost acknowledgement, preserved Light and Dark edits, a different saved draft, deferred publication readback, successful publication and a staff grant or account change. Five of six fail against the unpatched base. All six pass with the candidate. The existing disposable PostgreSQL suite verifies the actual draft, publication and permission contract. Consumer regression tests cover all 22 origins in both appearances. [Sanitized execution log](../evidence/feature-palette-write-recovery.log)

Agent 2 integrated the byte-identical implementation at Admin `ba8bc97be61b130f68d71b7256e78cb16ba868bd`. All six checks passed on the integration revision. [Integration receipt](https://github.com/momojdy/tiss-admin/blob/ba8bc97be61b130f68d71b7256e78cb16ba868bd/README_PRODUCTION_READINESS.md) · [Passing Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50066327799) Agent 3 can compare the preview and conflict states using the same synthetic draft in both appearances. Agent 4 can replay the client and SQL cases on the integration revision. The coordinated mounted and hosted publication checks remain open. The isolated run used synthetic records and did not publish hosted content.
