# General Favs — compact shop flow

- Remove repetitive directory shop-count footers, update timestamps, missing-hours labels and zero-follower filler. Keep the real followed count in its tab header.
- The per-shop three dots open a compact dark dropdown with Find similar shops and Unfollow (Follow for an unfollowed shop). The existing signature header menu and batch grouping stay separate.
- Similar shops opens a dedicated, closeable screen with the selected merchant in a dark header, related shops, real follow actions, and horizontally scrolling product images and prices. Closing restores the prior directory state.
- Use existing authorized market-scoped recommendation and relationship APIs; never populate the screen with demo merchants or products. Group and note persistence remain unchanged.

Verification: 129 General regression tests and full TypeScript passed before synchronization. Expo lint reported zero errors and existing warnings. The live related-shop query returned a legitimate empty state for sampled accounts and denied anonymous execution; a non-empty live recommendation and native-device rendering/tap-through still require verification. No migration or application release is included.

Icon refinement: the row menu uses 19 px unfilled search and heart-minus/plus outlines with the same 1.25 stroke as Messages. Menu layout, labels, actions and backend behavior are unchanged. All 22 focused regression tests passed; Expo lint reported zero errors. Native-device visual verification remains outstanding.
