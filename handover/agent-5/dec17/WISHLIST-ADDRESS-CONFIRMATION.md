# Wishlist delivery preference confirmation

WP-04 and WP-08. Consumer base `dc7646d7c1a4ba5c7d5967521b597b017bf7b07c`. Tiss Admin base `05df9e45bf2e951c44167a81e552e828df170689`. [Consumer patch 0034](../patches/0034-consumer-wishlist-address-confirmation.patch) and [Admin patch 0035](../patches/0035-admin-wishlist-address-copy.patch).

| Consumer action and stable IDs | Business Space | Admin and CMS | Contract and permission |
| --- | --- | --- | --- |
| Open Wishlist settings, choose a complete saved address, retry, or add an address. `WTX-PROFILE-PREVIEW-C-d4529ba0e668`, `WTX-GENERAL-C-3b3c0c2122fa`, `WTX-GENERAL-C-fe251d5d3324` and `WTX-GENERAL-C-b9911a0681d0`. | The buyer's private preference has no Business Space management operation. Goodies fulfilment uses the existing gift delivery contract. | Account Studio gains three presentation fields under `dictionary.account.social.wishlistaddresssettings` and `dictionary.account.social.profilewishesscreen`. The labels cover the saved-address fallback and unsuccessful selection of an existing or newly added address. | The current Buyer owns `user_addresses` and the `user_profile_visibility.wishlist_delivery_address_id` preference. The tracked trigger checks address ownership and required contact fields. Only a current owner read enables use of the selected address. Staff manage copy through current CMS grants. |
| Add a new Goodies wish after choosing a destination, or view another member's wishlist. | Existing Goodies gift fulfilment scope applies at the approved order stage. | Address content and account preference are operational user data. Published copy can explain the gift path. | The wishlist passes an address ID to its owner view only after a successful read. The existing public wishlist, gift deadline, publication and recognition contracts still govern what other accounts can see. |

The patches reuse the existing address book and [wishlist preference trigger](../../../supabase/migrations/20261214124825_wantiss_private_wishlist_address.sql). The client sends one preference write, then confirms the exact selected address from the same account's persisted preference. This also resolves an interrupted response when a fresh owner read confirms the requested ID. During saving, retry or account changes, new wishes cannot use a stale destination. After either save outcome the owner screen reloads the canonical list and preference. The default-complete-address fallback remains the existing read behavior.

The `A5-WISHLIST-ADDRESS-01` through `07` tests execute the scoped route, registry and preference service with synthetic responses. They reuse the Creator, unrelated Buyer and address ending `0521` from Agent 4's [member fixture](../../agent-4/scripts/member-creator.native.test.cjs). The native fixture independently verifies owner readback and denies another Buyer the address and preference. The existing disposable CMS fixture exercises draft privacy and publication of all three fields for `en`, `ht`, `fr`, `es` and `zh-CN` with synthetic text.

Agent 2 owns source integration. Consumer scope is the Wishlist screen, its address settings, its delivery service and the matched registry. Admin scope is the three existing Account Studio fields. No migration or content publication is requested. Agent 3 owns the visual checks. Agent 4 can mount the exact address fixture through owner selection, failed selection, account change, and the existing Goodies wishlist route. Authored translation review, mounted end-to-end verification of these changes and hosted release acceptance remain open.

## Current registry replacements

The registries were reformatted on both main branches. Apply [0038](../patches/0038-consumer-wishlist-address-current-registry.patch) and [0039](../patches/0039-admin-wishlist-address-current-registry.patch) instead of 0034 and 0035 at Consumer `4b387474bceba7b500e03d6b2c0249d89d551c04` and Admin `3eba38bdde7b0f242f4349b5e80b880eb2e9e055`. They carry the same Wishlist behavior and fields. [Current combined verification](../evidence/published-works-and-wishlist-current.log)

## Replay

Use detached checkouts at the pinned revisions. Set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to those checkout roots with dependencies installed. Run from the Consumer handover checkout.

```bash
a5_handover="$PWD/handover/agent-5"
a5_consumer="$a5_handover/patches/0034-consumer-wishlist-address-confirmation.patch"
a5_admin="$a5_handover/patches/0035-admin-wishlist-address-copy.patch"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_admin"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply "$a5_admin"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none --test-reporter=tap \
  "$a5_handover"/dec17/{wishlist-address-confirmation,cms-publication,creator-draft-copy}.test.cjs
(cd "$HOME_CONSUMER_ROOT" && node --test tests/{goodies-addresses,creator-draft-session}.test.cjs && ./node_modules/.bin/tsc --noEmit && npm run lint)
(cd "$TISS_ADMIN_ROOT" && npm run typecheck)
```

With `WANTISS_PG_CLIENT` and `WANTISS_NATIVE_PG_BIN` set to the local `pg` module and PostgreSQL 17.6 binaries, use `WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" node --test --test-isolation=none handover/agent-4/scripts/member-creator.native.test.cjs`. Use the [Admin parity runner](../scripts/admin-home-parity.sh) from the Admin root with `HOME_CONSUMER_ROOT` set to the paired Consumer root. [Sanitized results](../evidence/wishlist-address-confirmation.log)
