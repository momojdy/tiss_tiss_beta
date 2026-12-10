# Screen state matrix

## WP-02 · Initial states to reconcile

| Surface | Applicable state families identified in source or requirements | Evidence still needed |
| --- | --- | --- |
| Consumer auth and role host | Loading auth state, sign-in, registration stages, reset, buyer, vendor, courier, session loss and recovery | [Ten public browser captures](screens/WTX-CONSUMER-AUTH-C-b7afa87d5047.md) cover sign-in, registration, validation, synthetic recovery and return. Real local Auth covers Buyer, B&P 2P and approved courier entry. Further roster states and native checks are open. |
| First Business Space workspace | Onboarding, pending review, requested corrections, resubmission, approval and workspace entry | Applicant upload and resubmission passed in Chromium. An authorized staff session approved through the same RPC used in Tiss Admin. [Integrated evidence](WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json) |
| Goodies Courier | Loading, error and retry, empty, offered, accepted, picked up, completed return, available and offline, cash consent, location permissions and errors | Chromium verified foreign empty, own offer, acceptance, pickup, delivered empty and session return. Permission and background location need device evidence. [Courier trace](screens/WTX-APP-MODE-K-4e8d2174ccf1.md) |
| Tiss Admin authentication | Sign-in, create, forgot, sent, invite, reset, blocked | Check actual visibility and least-privilege outcomes for valid, expired and missing sessions or grants. |
| Marketplace search | General search, cart-origin search, results, history, empty, cancel and return | [Seven cart captures](screens/WTX-MARKETPLACE-C-d2d1942d623c.md) cover cart selection, search entry, picture and voice sheets, results and return to the cart. General search, remaining variants and installed-device checks are open. |
| Consumer and Business Space inbox | Empty and populated, read and unread, single and mixed origin, palette fallback, offline and reconnect | Reconcile Addendum 01 isolated browser evidence with current CI and later installed-device and signed-in cross-role checks. |
| Admin Feature Color Palette | Initial defaults, draft, published, restore, invalid values, denied actions and publication conflict | Link existing isolated SQL and browser proof. Validate installed behavior and the eventual authorized reader on the shared environment. |

These entries are state families for the initial review. State IDs and an acceptance denominator require a complete runtime trace.
