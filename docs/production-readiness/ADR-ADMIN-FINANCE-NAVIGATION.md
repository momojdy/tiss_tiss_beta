# Admin Finance navigation and refund read-back

WP-02 continues from Wantiss `010bedcc` and Tiss Admin `360d587`. The master prompt attachment matches the previously recorded copy. Both remotes and worktrees were checked before the patch.

Resolve related services through the existing directory and its access rule. Finance and Analytics share exact matching and the existing Stayz and Arts & Lits display aliases. Falling back to a default service could associate an unrelated financial record with the wrong workspace. Unknown labels stay in the source view, and viewers without service access do not get the link.

Keep `inv` and `rfd` as separate entry keys for one renderer. Use the pending and approved request amounts returned by the tracked Finance snapshot. Remove the drawer's in-memory refund submission and preserve the existing protected financial action queue. The local action had no server acknowledgement and could display success without a persisted request. The legacy refund requests and the financial action queue need reconciliation under WP-14 before adding a drawer mutation. No migration or grant change is required for this read path. Consumer and Business Space have no UI changes for this staff-only navigation.

The disposable Finance fixture uses three distinct wallet transaction records in `scripts/admin-local-staff-browser.cjs`, one linked to a pending refund request. Fixture records live on the runner's private PostgreSQL socket and are removed with the cluster. Chromium verified both drawer entry paths, the two recognized service aliases, an unknown service, and Finance-only access. The baseline failed to show the pending request amount. [Test results and screenshot hashes](WP02_ADMIN_FINANCE_NAVIGATION_VERIFICATION.json)
