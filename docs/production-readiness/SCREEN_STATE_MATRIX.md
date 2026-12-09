# Screen state matrix

## WP-02 · Initial states to reconcile

| Surface | Applicable state families identified in source or requirements | Evidence still needed |
| --- | --- | --- |
| Consumer auth and role host | Loading auth state, sign-in, registration stages, reset, buyer, vendor, courier, session loss and recovery | Record each rendered variant and entry/return route. Verify cross-role auth in an isolated environment. |
| Tiss Admin authentication | Sign-in, create, forgot, sent, invite, reset, blocked | Check actual visibility and least-privilege outcomes for valid, expired and missing sessions or grants. |
| Marketplace search | General search, cart-origin search, results, history, empty, cancel and return | Visit both branches at current revisions and verify back navigation, cart preservation, and source-specific controls. |
| Consumer and Business Space inbox | Empty and populated, read and unread, single and mixed origin, palette fallback, offline and reconnect | Reconcile Addendum 01 isolated browser evidence with current CI and later installed-device and signed-in cross-role checks. |
| Admin Feature Color Palette | Initial defaults, draft, published, restore, invalid values, denied actions and publication conflict | Link existing isolated SQL and browser proof. Validate installed behavior and the eventual authorized reader on the shared environment. |

These entries are state families for the initial review. State IDs and an acceptance denominator require a complete runtime trace.
