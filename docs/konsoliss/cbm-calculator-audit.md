# Konsoliss CBM calculator

The calculator is a local packing estimate, separate from a paid booking or warehouse verification. It retains 173 products, their estimated or source-backed shipping envelopes, and the original visual layout. The empty shipment cycles through mixed demonstrations with a three-second empty interval. Demonstrations do not change selected capacity or populate the shipment. Occupancy and weight advance when items settle. Manual selections remain intact until cleared. Restricted cargo requires the carrier's approval.

The administrator edits calculator copy through the existing Konsoliss content editor and preview; save and publish continue to use the existing permission and optimistic-version checks. The consumer and admin preview share the same calculator assets and content defaults.

Run the calculator tests with `node --test tests/konsoliss-cbm.test.cjs tests/konsoliss-cbm-ui.test.cjs`. Tests verify catalog size, reference meshes, packing bounds and no overlapping envelopes, capacity recommendations, demonstrations, warnings, incremental quantity changes, and UI interaction. Catalog dimensions are indicative, not a warehouse quote. Procedural models are approximations, and native-device rendering must be checked before claiming pixel equivalence.

The live CMS contract includes 329 homepage keys, including the calculator's localized dynamic metrics, fit messages and controls. Editing a calculator field refreshes the isolated Admin calculator preview; a customer's open calculator keeps its in-progress selection. Document cache identity includes the embedded asset content, theme, locale and calculator copy. Static CMS text is escaped and rendered without cascading replacements.

The separate CBM CI job runs the 16 focused tests and opens the exact offline embedded calculator in Chrome at 390 × 745 and 320 × 600. This isolates calculator regressions from other features. The Chrome report distinguishes browser verification from native-device acceptance. The approved layout and product/model data are not modified by these CMS changes.

## Shipping envelope and fit feedback

Flat, tall and compact are preferences. First preserve a working arrangement. On failure, try other shapes with identical volume, groups of smaller items beside larger items, allowed rotations and edge positions. The search is bounded for mobile performance. A failed search cannot prove geometric impossibility. Weight support, upright and flat rules, protective padding and container limits still apply.

The popup uses existing Content Editor labels. Accepting a suggestion uses a tested complete layout. Closing it keeps the requested capacity and mix. The calculator does not amend a booking. Customer approval is required to change capacity. The minimum booking remains 0.02 CBM.

In the Expo Web run, Flat at 0.035 CBM adapted to hold boots, socks and a charger. At 0.020 CBM the popup identified the boots and offered 0.033 CBM. Accepting placed all three. The estimated boots alone occupy 0.026656 CBM without protective padding.
