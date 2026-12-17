# Stayz listing and review confirmation

Consumer base `315582e505be8290d297908e7a6874c09e17047b`. Tiss Admin base `9f476b6dcd36c3cf86fb29d53c026579ac7600bd`. [Patch 0028](../patches/0028-consumer-stayz-property-read-state.patch) changes the Stayz listing read in Business Space. [Patch 0029](../patches/0029-admin-stayz-review-confirmation.patch) changes the Stayz Properties review panel. Both include their targeted regression cases. No migration reservation.

| Pillar | Existing authority and changed behavior |
| --- | --- |
| Consumer | The Stayz discovery projection uses the established published, bookable and verified-market predicates. Buyer market and feature gates still apply. Admin's publication confirmation does not imply Buyer Home visibility. |
| Business Space | Stayz feature workspace and listing filter `WTX-BUSINESS-SPACE-V-44bb361ce741` and `WTX-BUSINESS-SPACE-V-9b869072f8f6-2`. The merchant discovery status read keeps the current account, workspace, feature and refresh revision. Pending, malformed and failed reads suppress old rows and misleading empty totals. Draft, edit and submission continue through the existing Stayz wizard and current owner/admin rules. |
| Admin | Ecosystem → Stays → Properties. Country selector `WTX-STAYZ-A-a9df6148f319` and existing verify, clear and decision controls `WTX-STAYZ-A-b57683f750f4-2` through `-7`. Each confirmation is bound to the current staff account, grants, property and version. The panel confirms country changes against the exact location and verification record and checks publication decisions against the exact property state. An uncertain write requires a fresh read before another decision. |
| CMS and Supabase | The property name, location, physical country verdict and publication flag are business records. Platform labels and explanations remain presentation. The existing `wantiss_stayz_merchant_discovery_status_v1`, `wantiss_stayz_country_review_v1`, `wantiss_stayz_verify_country_v1` and version-bound review decision stay authoritative. Staff decisions use `ecosystem:edit` and `content.publish:manage`. The merchant read uses workspace membership. |

`A5-STAYZ-READ-01` covers the merchant's exact workspace, current revision, malformed transport, confirmed empty and dedicated wizard authority. `A5-STAYZ-READ-02` covers Admin country verification and clear, approve, reject and withdraw, revoked access, stale forms and unconfirmed recovery. The existing source fixtures use synthetic data. Agent 1's native PostgreSQL Stayz test separately verified the existing workspace adapter with isolated core fixtures, reused draft identity, workspace membership, stale review and role revocation. A mounted cross-role run should reuse the same created property UUID for Merchant, Admin and Buyer. [Agent 1 authority map](../../agent-1/dec17/merchant/AUTHORITY.md) · [Sanitized execution](../evidence/stayz-property-readback.log)

Agent 2 owns paired application integration. Agent 1's read-only catalog found the Stayz core operations and did not find the three tracked versioned workspace, save and review RPCs. Their approved activation, current hosted readback and mounted property acceptance remain open. These patches preserve the existing unavailable paths and introduce no legacy substitute writer.

## Reproduction

Export `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` pointing to the pinned detached checkouts with locked dependencies installed. Run from a Consumer checkout that contains this handover:

```bash
a5_patches="$PWD/handover/agent-5/patches"
a5_check="$PWD/handover/agent-5/scripts/admin-home-parity.sh"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_patches/0028-consumer-stayz-property-read-state.patch"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_patches/0029-admin-stayz-review-confirmation.patch"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_patches/0028-consumer-stayz-property-read-state.patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5_patches/0029-admin-stayz-review-confirmation.patch"
(cd "$HOME_CONSUMER_ROOT" && node --test --test-isolation=none tests/stayz-vendor-discovery-status.test.cjs \
 tests/stayz-buyer-discovery.test.cjs && ./node_modules/.bin/tsc --noEmit && npm run lint)
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && bash "$a5_check")
```

For the existing native verification, set `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` to local PostgreSQL 17.6 binaries and the resolved `pg` package directory, respectively. Run `WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" node --test handover/agent-1/dec17/merchant/test-stayz-workspace.cjs`. The script creates and removes a disposable database.

Agent 2 integrated the patches at Consumer `fa9e85bae400b9bdb64ab0440331e88f52f23b0d` and Admin `cef8f23ac75a450e88ae0d72179a66c9a43420c0`. Admin also clears the old selection on staff change or loss of the read grant. The integration passed eight focused Admin checks, 202 parity and regression checks, and hosted Admin validation. [Paired integration evidence](../../agent-2/evidence/dec17-stayz-property-readback.json) · [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50077345651)
