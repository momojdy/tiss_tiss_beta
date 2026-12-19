# Favs follow-directory flow and Wantiss typography correction

Reference: ScreenRecording_12-19-2026 11-53-00_1.mp4, 19.4 seconds. Inspected timestamped visual samples across the whole recording at one-second intervals, plus denser inspection of its final shortcut sheet. This is a functional flow reference, not permission to copy another application's branding or pixels.

| Time | Observed interaction | Wantiss implementation |
|---|---|---|
| 0–1s | Follow feed shortcut rail and publications | Existing live Favs rail and varied publication geometries; key labels use heavier system-native Wantiss type |
| 2–3s | Followed shops, products visible, five destination tabs | Live directory defaults to expanded; inline tab navigation, search entry, brand palette, compact merchant rows and actual price/product-strip data |
| 4–5s | Category and ordering menus | Counted category/status chips and sorting options open over existing list with a dismissible dim backdrop |
| 6–7s | Dedicated advanced filter page, reset and confirm | Draft selection, real counts, reset without request until confirmed, dismiss discards edits |
| 8–10s | Compact/expanded layout toggle | One control changes product visibility without refetching directory or changing filters |
| 11–14s | Manage, batch cleanup, selected count, grouping and unfollow | Existing real special/regular follow groups, loaded selection within server's existing 50-shop atomic batch cap, confirmation before unfollow, filter unavailable shops for cleanup |
| 15–17s | Separate search, frequent-shop suggestions, keyboard and results | Search begins with recorded frequent visits, queries both followed and other discoverable stores in parallel when entered text is present, returns to cached directory state |
| 18–19.4s | Shortcut sheet | Actual Wantiss messages, home, Me, cart, General orders, activity, saved, and support/feedback/report routes; real unread count from shared dock indicator |

Font hierarchy: existing Home F_INTER (System) font family. Live directory shop names and primary headings 900, key filter/button/title labels 800, less prominent secondary labels 500–700. Favs live feed rail and filters use 800, publication author names 900, price labels 900; only live presentation is overridden, preserving design-preview media geometry and styling. No non-Wantiss design assets or unrelated theme changes.

No new backend tables, records or gates. Actual General directory RPCs, commerce routes, preferences and merchant data remain the source of truth. "Set group" uses existing persisted Special/Regular follows; arbitrary custom named groups are not introduced. Batch selection is limited to 50 shops already loaded by the server contract, not 100 from the reference. Report opens Wantiss support with a report-specific subject, not an unimplemented action. Device-level screenshot and native tap verification are not yet performed. Existing payment and merchant-verification restrictions remain unchanged.

Verification: 118 General-specific regression checks passed, including six additional recording-flow checks. TypeScript passed. Expo lint passed with 0 errors and 1661 warnings (previously 1660). Direct lint of the modified App.tsx still reports 82 React compiler error-boundary diagnostics; baseline lint of the previous main App.tsx confirms the same 82 errors. Authenticated live Supabase probe passed frequent-shop suggestions and disjoint followed/discovery search payloads, without changing data.
