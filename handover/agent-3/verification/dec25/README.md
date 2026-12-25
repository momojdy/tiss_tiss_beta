# December 25 visual delivery

Consumer application `a078b3badf4528a5d8572101407072bdce4ff96c` matches refreshed main `41a754dfbe67e33fa7c183d241d300e1578bd793` for the scoped application files. Admin main `207113a14a8bbc2b886e0b7e04e525ea1c7a2ba5` adds a Message Reports README receipt to `46a2e790cc6226cb95f8fe4f7de7aa6f6fed91c9`.

## Integration and exact source locks

All ten patches in the [evening integration sequence](../dec24-evening/README.md#agent-2-integration-batch) and both original Group Buy deltas still apply and await Agent 2’s Consumer integration commit. The clean revision reproduces the test’s diagnostic mismatch. The source guard correctly rejects a deliberate unauthorized edit with the exact new Group Buy diagnostic and restores the previously approved source bytes. Integrate the [original diagnostic correction](../dec24-evening/group-browse-rejection-label.patch) and [original disabled-state correction](../dec24-evening/group-browse-disabled-state.patch). Join and Start group remain display-only. The existing batch passed 70 scoped checks and 21 protected purchase checks in isolation. [Main failure](guard-main.log) · [Queue status](queue.log) · [Scoped tests](queue-focused.log) · [Purchase](queue-purchase.log)

The new [Buyer kit-caption patch](general-selected-kit-caption.patch) presents the existing server display name in the Product selection summary. It falls back to the original name when the display name is empty and preserves the SKU ID, option groups, price and quantity. One exact reverse edit in the Buyer adapter manifest keeps the preceding adapter hash and original Product hash fixed. The replay verified exact restoration and rejected a deliberate unauthorized comment on both protected files. The supplementary patch passed 90 focused checks and Consumer TypeScript with the original queue. [Main lock replay](mutation-main.log) · [Candidate lock replay](mutation-candidate.log) · [Focused tests](caption-guards.log) · [TypeScript](caption-typecheck.log)

Agent 5 owns 0068 merchant draft and 0069 Admin copy. An isolated index verified that the Buyer caption and 0068 merchant manifest hunks apply together and preserve both source boundaries and the unchanged Product screen entry. Agent 1 owns the supplier alias and kit contract and publication guard. [Compatibility result](manifest-pair.log) · [Agent 5 scope](../../../agent-5/dec25/GENERAL-AND-STAYZ.md) · [Agent 1 scope](../../../agent-1/dec25/README.md#general-batch-for-agents-2-4-and-5)

## Mounted scenarios

| Area | Evidence |
| --- | --- |
| Buyer Product | Normal Home → Showcase → Product. The failed Group Buy read recovered, active offers rendered, expired offers stayed hidden, and a successful empty group read hid the section. USD 15.90 stayed bound to the selected double kit, which sorted first among offers. Model, Kit and Packaging were separate groups. Main displayed the raw supplier code and omitted Chromium disabled semantics. The isolated candidate displayed the authored name and exposed disabled state at both widths. [Baseline](kit-main.log) · [Candidate](kit-candidate.log) |
| Supplier photos | Synthetic SKU aliases shared one canonical photo, and two media records produced two gallery positions. The deliberately unavailable image used the existing branded fallback. Empty and failed gallery reads displayed the existing Photos unavailable state. The browser used controlled responses representing the new contract. |
| Merchant markets | The existing campaign markets component passed failed read and retry, eligible and ineligible control states, the live campaign label at USD 9.00, and a confirmed empty state after a synthetic SKU change. The transport served synthetic reads with zero writes. [Mounted result](merchant.log) |

The [Buyer PNG](buyer-kit-selected-320-dark.png) maps to `WTX-GENERAL-C-3f562e4fe4b2` and selector `WTX-GENERAL-C-1c54470c95b1`. The [Merchant PNG](merchant-group-markets-320.png) maps to parent `WTX-BUSINESS-GENERAL-V-5ad3a73c5413`. Both use Chromium 156.0.8078.79 on Linux, Playwright, DPR 1 and a 320 × 740 viewport. Buyer used an English synthetic account in manual dark with the isolated visual queue and caption patch. Merchant used the existing light palette with a fixture-only SKU switch. The wide replay used 430 × 932. The prior five-language Group Buy and Glowz evidence remains reusable.

## Reproduction

Apply the prior queue in an isolated Consumer checkout. Apply the supplementary patch for the new Buyer caption. Export the normal Consumer application with the existing synthetic configuration. The reused baseline web export was sourced at `41f2d666` in the prior run. The current Buyer application, assets, routing config and dependency files were compared and matched that export’s source.

```sh
node handover/agent-3/scripts/verify-group-buy-source-lock.cjs "$CONSUMER_CHECKOUT"
node handover/agent-3/scripts/general-kit-and-media-visual.cjs "$MAIN_WEB_EXPORT" "$RESULTS"
EXPECT_GROUP_DISABLED_STATE=1 EXPECT_KIT_DISPLAY_CAPTION=1 VISUAL_CAPTURE=1 node \
  handover/agent-3/scripts/general-kit-and-media-visual.cjs "$CANDIDATE_WEB_EXPORT" "$RESULTS"
node handover/agent-3/scripts/export-merchant-group-markets.cjs "$CONSUMER_CHECKOUT" "$MERCHANT_WEB_EXPORT"
VISUAL_CAPTURE=1 node handover/agent-3/scripts/merchant-group-markets-visual.cjs "$MERCHANT_WEB_EXPORT" "$RESULTS"
```

Use Playwright and `CHROMIUM=/usr/bin/chromium` with local browser dependencies. The browser serves the app on loopback and intercepts synthetic data.

## Open gates

- **Consumer integration.** Agent 2’s revision for the visual series, Group Buy, Sticker, Stayz, Wallet and voice is pending. Verify only affected cases at the resulting commit. The repository already contains Agent 4 and Agent 5’s isolated Sticker and Stayz reports.
- **Independent feature reservation.** Prezo Filters presentation was requested through the repository handover. Agent 2’s confirmation is pending. Agent 5 retains Konsoliss booking operations.
- **Native.** The newest verified development APK is run `50859345257`, artifact `17464450699`, ARM64, from Consumer `635d7503`. The Expo dependency lock, app config and Android project match between the artifact source and tested application. A dependency alignment requires a fresh compatibility check and matching artifact. The x86_64 executor lacks KVM, a connected device and an iOS simulator. Installed safe areas, audio, keyboard, animation, gestures, text scaling and appearance require an authorized target and isolated Metro. [Preflight](native-scope.log) · [Artifact and test requirements](../../../agent-4/dec24/README.md#android-and-ios)
