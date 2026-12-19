# General Favs signature menu and shop management

Reference: founder screenshot IMG_9522.png, showing the followed-shop management sheet. Wantiss retains its own colors, typography, icon system, actual shop identities and light/dark modes.

## Navigation and behavior

- The directory header and search-header signature three dots open the existing shared `PaletteQuickMenu`, with the standard Wantiss logo and 11 action contract: Home, Messages, Notifications, Wallet, Saved, My Orders, Recent Activity, Help Center, Feedback, Business Space and Dark/Light Mode. General Saved and General orders use their existing in-modal navigation; remaining destinations use their existing application hosts. Live unread counts use the existing shared inbox subscription. Regular typography is opt-in only for this Favs use; other features' label weights are unchanged.
- The shop-row three dots open a contextual Wantiss sheet, not the universal menu. Its five actions for followed shops are Find similar shops, Set group, Special follow (or remove), Unfollow (confirmation), Shop note. The actual selected shop name and any saved group/note are displayed. Unfollowed recommendations show available similar and follow actions, not unauthorized organization controls.
- Similar shop results return to the source query, search/list mode, loaded page and scroll state; the normal directory layout stays unchanged. Modal host inline presentation keeps both sheets in the existing presentation layer instead of stacking a second native modal.
- Set group is independent from Special follow, supports creating, selecting, clearing and deleting named groups, and also serves the existing 100-shop management selection. One named group per shop; up to 50 named groups per buyer/market, group names up to 40 characters. Notes are private, editable, searchable, up to 160 characters, and can be cleared by saving an empty note. Group names are also searchable. Deleting a group preserves followed relationships and notes. Unfollowing cascades to remove that shop's private metadata. No demo rows or payment/merchant authorization changes.

## Database and verification

Applied live migration `20261219041334_wantiss_general_favs_shop_organization`. Private tables are RLS-enabled and have no direct read grants for anon, authenticated or service role. No direct policies are intentional: narrow authorized RPCs are the only client path. The directory reads private metadata using both buyer and market identifiers. Organization checks the existing authenticated account actor, listed market, every selected follow, group ownership, length limits, maximum of 100 IDs and existing advisory transaction lock. The grouping RPC grants authenticated execution only. Security advisor reported RLS-without-policies notices on the private tables, consistent with their intended RPC-only access.

Rollback-only database checks created/assigned a group, saved and searched a note, proved another buyer could not see or assign the first buyer's group, cleared and deleted groups without losing notes, blocked unfollowed and anonymous operations, rejected 101 IDs, and verified metadata cascade. Another rollback-only check assigned and cleared a group across all 42 available distinct business IDs. No test data persisted.

- 126/126 General regression checks passed.
- TypeScript passed. Full Expo lint: zero errors, 1,666 warnings. Explicit App.tsx lint still reports the same 82 pre-existing errors as the prior baseline; no new errors in the touched feature files.
- 35/47 shared palette/appearance/protected Home tests passed, with the identical 12 protected-source replay failures reproduced using pre-change source from main.
- Actual iOS/Android rendering, keyboard, animation and device tap-through remain to be verified; this is a source/backend-tested change, not a claim of pixel-perfect native rendering or complete app release readiness. External universal shortcut return uses existing destination-host back behavior.
