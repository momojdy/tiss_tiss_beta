# Admin Home shopping-scroll parity

Consumer `4b387474bceba7b500e03d6b2c0249d89d551c04`, Admin `3eba38bdde7b0f242f4349b5e80b880eb2e9e055`. [Patch 0040](../patches/0040-admin-home-shopping-scroll-parity.patch) is an Admin-only mirror update.

The refreshed clean pair failed exactly two assertions in the existing parity suite. Both compare `HomeChannelScrollView.tsx` byte for byte. Consumer `2a61544` added an optional shopping pagination callback. Admin still had the earlier scroll body and lacked its small `shoppingScroll.ts` dependency. The candidate copies both exact Consumer modules into the local Admin mirror. The Admin preview continues to use the scroll body without providing a shopping callback.

Agent 2 owns source integration. Candidate scope is Admin `src/features/admin/lib/HomeChannelScrollView.tsx` and `shoppingScroll.ts`. No fixture data, test edits, CMS publication, navigation changes or deployment are needed. The Home carousel, country selection and artwork still use the existing presentation. Agent 3 and Agent 4 can confirm mounted visuals and regression on the integrated revision.

In clean detached Admin at the pinned revision, use `git apply --check --whitespace=error` and apply 0040. Set `HOME_CONSUMER_ROOT` to the pinned Consumer checkout and run [admin-home-parity.sh](../scripts/admin-home-parity.sh). For assertion totals add `--test-isolation=none --test-reporter=tap` after `node --test`. Also run `node --test tests/home-channel-scroll.test.cjs tests/home-gestures.test.cjs` and `npm run typecheck`. [Sanitized results](../evidence/home-shopping-scroll-parity.log)
