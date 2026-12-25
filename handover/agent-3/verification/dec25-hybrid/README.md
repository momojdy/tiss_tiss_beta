# December 25 hybrid operator presentation and refreshed visual queue

The founder approved both business and independent ownership for Glowz and Gatherz. Context and grants remain server-scoped. The approval covers ownership only. [Issue 39](https://github.com/momojdy/tiss_tiss_beta/issues/39)

| Input | Revision |
| --- | --- |
| Consumer audited | `9c5b9e5727a7b21c0b0e7265a2366b845d35d303` |
| Consumer application tested | `b911bc4a45fcef95f7aef6a3991249124d2ec7dd` |
| Admin audited | `567bc9d1ed6cb4b4eee171a445134afe874cf696` |
| Admin main observed | `77e9f4648461ac62a7b2ee7f604466f1ece62add` |

## Agent 2 integration order

All ten existing visual patches still apply. The old diagnostic correction is now present in the expanded exact-source rejection assertions on Consumer main. Omit the original patch file. The current remaining failure is the Group Buy spec comparing current quantity-pricing source directly to the older Group Buy stage. [Current test correction](current-group-buy-guard.patch) reuses the existing exact restoration of the quantity scope, quantity pricing, media labels and size evidence layers before checking the Group Buy hashes. Any unapproved source change still fails at the applicable exact layer. [Main failure](main-guard.log) · [Deliberate mutations and restored hashes](current-mutation.log)

Apply the [evening ten-patch queue](../dec24-evening/README.md#agent-2-integration-batch) and the existing [Group Buy disabled state](../dec24-evening/group-browse-disabled-state.patch). Then apply the current guard patch and the [rebased Buyer kit caption](current-kit-caption.patch). The caption uses the existing authored variant display name and preserves the option selection, SKU identity and price logic. Its separate reversible layer retains the original Group Buy, quantity and Product boundaries. The prior caption patch is superseded. The two rebased patches passed 63 focused checks and all 21 purchase guards. [Queue application](current-queue.log) · [Focused checks](caption-current-guards.log) · [Purchase](caption-current-purchase.log)

Agent 2 retains all Consumer integration. The latest verified queue application ran in an isolated index. Record the integration commit and rerun the protected source and mounted cases against it. The original screenshots remain applicable to unchanged visual paths.

## Hybrid context presentation

Apply [the visual patch](hybrid-operator-visual.patch) after Agent 5 Consumer 0086, 0090 and 0095. It updates only `OperatorWorkspace.tsx` in that candidate. Each existing context is a keyboard-operable button and exposes a pressed state. The selection uses a check icon, border and feature palette. The read and error labels reuse registered copy. Feature appearance uses the existing Glowz and Gatherz settings independently of Main. Auth, grant checks, record reads, writes, scope invalidation, adapter and CMS registry remain owned by the existing contracts. Raw operator IDs distinguish contexts while the v1 projection has no authorized operator display names.

Four mounted Chromium runs verified both palettes, 320 × 740 and 430 × 932, failed read and retry, confirmed empty state, a delayed business response followed by switching to independent, stale-view clearing, revoked-context recovery and independent-only operation without a workspace. All requests were intercepted synthetic RPCs, with zero writes. The locale fixture hydrated English, French, Haitian Creole, Spanish and Simplified Chinese through the existing account preference bootstrap and used Agent 5’s published fixture rows. The copy markers verify bindings. Authored translations remain a CMS task. [Baseline](operator-before.log) · [Candidate](operator-after.log) · [Five account settings](operator-locales.log) · [TypeScript](candidate-typecheck.log) · [Scoped lint](operator-lint.log)

| Synthetic render | Existing feature anchor | Metadata |
| --- | --- | --- |
| [Glowz independent](glowz-independent-320-dark.png) | `WTX-GLOWZ-C-c3caefc547d3` | Chromium 156.0.8078.79, Linux, DPR 1, Playwright, 320 × 740, Glowz dark, Main light, reduced motion. |
| [Gatherz independent](gatherz-independent-320-dark.png) | `WTX-GATHERZ-C-7d133be21bb2` | Chromium 156.0.8078.79, Linux, DPR 1, Playwright, 320 × 740, Gatherz dark, Main light, reduced motion. |

The PNGs are render evidence and provisional visual references for the shared workspace component. The anchors identify the parent verticals. Agent 2 assigns child screen and interaction IDs when the route is registered. Pending, rejected and restricted applications need an authorized status projection. The current v1 list returns authorized views only. Empty, failed and lost-access states use that boundary today. Provider profiles, staff assignments, availability, appointments, published event capacity and ticket selection need their owning read contracts and registered host routes. The private scheduling and inventory candidates provide no live Consumer actions. Existing product, event and ticket flows retain their design and data scope.

## Reproduction

With Consumer and Admin source pinned, use a disposable Consumer checkout. Apply Agent 5’s three operator patches, export the baseline, and apply this handover’s operator visual patch before exporting the candidate. Use Playwright and `CHROMIUM=/usr/bin/chromium`. The fixture ran with installed Expo 58.1.4 and the checkout requests Expo 58.1.5.

```sh
node handover/agent-5/dec24/export-component-fixture.cjs "$CHECKOUT" "$BASELINE" operator-workspace
node handover/agent-3/scripts/hybrid-operator-visual.cjs "$BASELINE" "$RESULTS"
git -C "$CHECKOUT" apply "$OPERATOR_VISUAL_PATCH"
node handover/agent-5/dec24/export-component-fixture.cjs "$CHECKOUT" "$CANDIDATE" operator-workspace
EXPECT_OPERATOR_PRESENTATION=1 node handover/agent-3/scripts/hybrid-operator-visual.cjs "$CANDIDATE" "$RESULTS"
node handover/agent-3/scripts/export-hybrid-operator-locales.cjs "$CHECKOUT" "$LOCALE_EXPORT"
node handover/agent-3/scripts/hybrid-operator-locales.cjs "$LOCALE_EXPORT"
node handover/agent-3/scripts/verify-current-group-buy-lock.cjs "$CHECKOUT"
```

The last command expects the rebased General guard and caption patches. Existing v1 decisions, drafts and route integration remain with Agents 1, 2 and 5. [Contract](../../../agent-1/dec25/evening/README.md#agent-5-callable-contract--supersedes-the-earlier-client-projections) · [Paired workspace](../../../agent-5/dec25/HYBRID.md)

## Other gates

Prezo Filters awaits Agent 2’s exclusive reservation. Integrated visual verification awaits the exact Consumer application commit. The old development APK predates the Expo lock changes. The newest build-only run failed at Gradle resolution. The independently published preview recovery has no isolated installed runtime evidence. Agent 4 needs an authorized ARM64 test device, new matching development artifact and isolated Metro. [Native status and artifact IDs](../../../agent-4/dec25-hybrid/README.md#native-and-release)

## Final main refresh and mounted Buyer result

Consumer main advanced to `01c8c52abb3fa7a958bbbd64439f7bfeef686ff2` through handovers. The application source under review remains `b911bc4a`. Admin integrated the same-account revocation and contradictory-record change at `5a6dc771c94eb66bf9d1c6cbf90f3797616ecc71`. The Admin receipt below is a source check. Agent 5 separately recorded mounted verification at the exact Admin revision. Live authority binding and route integration remain pending. [Admin receipt](admin-receipt.log)

The regenerated normal Consumer Expo export of the isolated current candidate passed Buyer Product at 320 × 740 dark and 430 × 932 light. The selected kit caption, exact SKU price, disabled Group Buy controls, failed offer retry, expired and empty offer states, and unavailable-photo fallback all passed. The [synthetic Buyer PNG](buyer-kit-selected-320-dark.png) maps to `WTX-GENERAL-C-3f562e4fe4b2` and selector `WTX-GENERAL-C-1c54470c95b1`. It used the same Chromium and Playwright settings as the compact hybrid captures and an English fixture account. [Executed log](current-kit-browser.log)
