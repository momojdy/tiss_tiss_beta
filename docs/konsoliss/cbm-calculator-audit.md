# Konsoliss CBM calculator

The calculator is a local packing estimate, separate from a paid booking or warehouse verification. It retains 173 products, their estimated or source-backed shipping envelopes, and the original visual layout. The empty shipment cycles through mixed demonstrations with a three-second empty interval. Demonstrations do not change selected capacity or populate the shipment. Occupancy and weight advance when items settle. Manual selections remain intact until cleared. Restricted cargo requires the carrier's approval.

The administrator edits calculator copy through the existing Konsoliss content editor and preview; save and publish continue to use the existing permission and optimistic-version checks. The consumer and admin preview share the same calculator assets and content defaults.

Run the calculator tests with `node --test tests/konsoliss-cbm.test.cjs tests/konsoliss-cbm-ui.test.cjs`. Tests verify catalog size, reference meshes, packing bounds and no overlapping envelopes, capacity recommendations, demonstrations, warnings, incremental quantity changes, and UI interaction. Catalog dimensions are indicative, not a warehouse quote. Procedural models are approximations, and native-device rendering must be checked before claiming pixel equivalence.
