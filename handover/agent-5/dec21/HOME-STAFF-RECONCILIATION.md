# December 21 Home parity and staff localization

Tested Consumer `69f6dca7619da29ec8eced244a0f33c7f905564e` and Admin `94f24651a2ec8d7a4d58a9ebaa3cc5f706c567f2`.

Admin 0040 is integrated at `1fa776dcdc1cca78d1d0a5fb3598570e4c96805b` with its prior hosted pass. The later Consumer scroll restore change in `6220b4cf4f046c722ed70143cfddcf8dad881f9d` added a bounded startup deadline. Fresh Admin still had the preceding scroll body. Both failing assertions compared that single module exactly. [Patch 0044](../patches/0044-admin-home-scroll-restore-deadline.patch) mirrors the actual Consumer module and passes the existing 203 assertions. The current Admin scroll and gesture cases and TypeScript also passed. The previous shopping-scroll candidate should not be reapplied. Agent 2 integrated 0044 at Admin `db87063cdf11f66d3a90b94c74aa237b2c3df12a`; hosted Admin validation passed. Mounted visual verification remains open.

Staff sign-in, invitations, errors, review labels and account language checks passed 24 assertions across the existing staff suites. They exercise five language choices, signed-out fallback, cached language ownership, out-of-scope writes and selected view labels. This is source-level verification. Mounted account and role changes remain open. The general importer role fixture separately verifies that a merchant cannot monitor all provider jobs, and that a read-scoped operator can inspect the matched job.

Run `git apply --check --whitespace=error` and apply 0044 in a detached Admin checkout at the pinned revision. Point `HOME_CONSUMER_ROOT` at the pinned Consumer checkout and execute [admin-home-parity.sh](../scripts/admin-home-parity.sh). Add `--test-isolation=none --test-reporter=tap` after `node --test` for assertion counts.

```bash
node --test --test-isolation=none --test-reporter=tap tests/{home-channel-scroll,home-gestures}.test.cjs
node --test --test-isolation=none --test-reporter=tap \
  tests/{staff-language,admin-shell-language,review-language,admin-account-language}.test.mjs \
  tests/{auth-routing,auth-transport}.test.cjs
npm run typecheck
```

[Sanitized Home, Works and staff results](../evidence/dec21-home-works-staff.log)
