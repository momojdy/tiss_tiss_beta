# Published Works read scope and gallery copy

WP-04 and WP-08. Consumer base `4b387474bceba7b500e03d6b2c0249d89d551c04`. Admin base `3eba38bdde7b0f242f4349b5e80b880eb2e9e055`.

| Consumer action and stable IDs | Business Space | Admin and CMS | Supabase and permissions |
| --- | --- | --- | --- |
| Open a member's Works, expand the gallery, open or discuss a Work. Overlay `WTX-GENERAL-C-91c31c4aa36d`, gallery `WTX-GENERAL-C-a3f223d61d18`, artwork `WTX-GENERAL-C-c7d3d3ef351d` and comments `WTX-GENERAL-C-dbb9f1f47638`. | Member-owned Works have no merchant operation. General product feedback and merchant media have separate source authorities. | Account Studio exposes six labels under `dictionary.account.social.profilepublishedworks`. Loading, heading, expand, accessible open label, privacy badge text, and comments are presentation. The existing Creator title template remains its own dictionary. | `wantiss_read_profile_works` applies signed-in, owner and block visibility. The `wantiss-works` bucket applies media access. Existing activity and discussion RPCs decide permissions for their own writes. The client requires a confirmed viewer and accepts rows from the selected creator, with private Works visible to their owner. |

The current request starts with no stale gallery. An app foreground refresh dismisses the prior gallery and reloads it on the current viewer's permission check. A confirmed empty list keeps the existing compact profile treatment. The retry state handles read failure and an unavailable source. An earlier request or activity response cannot show rows, invoke an old control or display an error for another viewer. Captions, artwork, reactions, restriction rules and moderation decisions remain source-authoritative.

`A5-PUBLISHED-WORKS-01` through `06` run the actual component with the Creator, connected Buyer, unrelated Buyer and Work IDs from [Agent 4's fixture](../../agent-4/manifests/member-creator-fixtures.json). The native suite verifies public, private and blocked access in disposable PostgreSQL. The paired CMS fixture checks unpublished and published gallery labels in all five storage locales with synthetic values. Authored translations, mounted and installed verification and controlled application integration remain open. Creator report intake and staff moderation still need an approved contract.

## Replay

Use detached Consumer and Admin checkouts at the pinned revisions. From the Consumer handover directory set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to those roots.

```bash
a5_dir="$PWD/handover/agent-5"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_dir/patches/0036-consumer-published-works-scope.patch"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_dir/patches/0037-admin-published-works-copy.patch"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_dir/patches/0036-consumer-published-works-scope.patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5_dir/patches/0037-admin-published-works-copy.patch"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none --test-reporter=tap \
  "$a5_dir"/dec17/{published-works-scope,cms-publication,creator-draft-copy}.test.cjs
```

Also apply Wishlist replacements 0038 and 0039 and add `wishlist-address-confirmation.test.cjs` to replay the combined suite. Run both type checks, configured Consumer lint, and the existing Goodies address and Creator session tests. Use `WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT"` and the pinned local PostgreSQL 17.6 runner described in the [Wishlist reproduction](WISHLIST-ADDRESS-CONFIRMATION.md) for the exact fixture sequel. [Sanitized results](../evidence/published-works-and-wishlist-current.log)
