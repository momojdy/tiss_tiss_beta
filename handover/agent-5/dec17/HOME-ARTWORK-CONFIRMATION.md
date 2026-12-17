# Main Home artwork confirmation

Consumer `f1ae1bdf02d5cc17ab3dfbdc3fdff74d8e113a26`. Tiss Admin `93f8637626b3cd282d39cb61b2e5719ad1f10db6`. [Patch 0027](../patches/0027-admin-home-artwork-confirmation.patch) is limited to `src/features/admin/screens/content/HomePageEditor.tsx`. No database reservation.

| Pillar | Operation and authority |
| --- | --- |
| Consumer | Main Home applies its independent appearance preference. The carousel uses the published light or dark CMS artwork. Missing or failing authored dark artwork follows the existing fallback. The temporary gradient applies only to the audited original image. |
| Business Space | Home category artwork is platform presentation. Merchant publication and market eligibility stay under their existing authorities. |
| Admin | Content Studio → Editor `WTX-CONTENT-SECTIONS-A-22808e303edb`. Existing artwork actions `WTX-CONTENT-A-298085a1f8d3` through `-4` cover Photos, Files, Publish and fallback. The editor locks the selected artwork operation while a picker is open. A returned file must still match the same signed-in editor and permissions. The pending field stays attached to the same light or dark slot until its exact asset row confirms publication. After an uncertain response, Check image status only reads. A confirmed private draft permits a later deliberate publish. Missing artwork must be replaced or cleared before publishing the page. |
| CMS and Supabase | Existing fixed Home key `wantiss.home`, independent `cat_*_asset_key` and `cat_*_dark_asset_key` fields, and `wantiss_cms_assets`. The existing CMS asset write and status RPCs enforce their own staff grants. Private previews keep their existing signed file reads. Customer retrieval still uses published asset resolution and the existing public Home contract. |

`A5-HOME-ARTWORK-01` uses a single synthetic Goodies category with separate light and dark assets. The four editor fixtures fail on the unpatched source and pass with patch 0027. They verify concurrent picker, account and grant changes, exact asset status recovery and independent fallback. The existing Consumer regressions verify every category asset in both appearances, the fallback gradient and the original artwork renderer. All 199 Home parity checks passed on the exact paired source. The artwork tests use stubbed editor transport and synthetic references. Mounted signoff for the changed editor, authored dark artwork and hosted publication remain open. [Sanitized execution](../evidence/home-artwork-confirmation.log) · [Earlier visual evidence](../../agent-3/verification/dec17-managed/README.md)

Agent 2 owns source integration. Agent 3 can replay the unchanged phone preview and the new artwork recovery state. Agent 4 can use the synthetic light and dark record sequence for isolated paired verification.

## Reproduction

Set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to detached checkouts at the pinned revisions. Install their locked dependencies. Run from the Consumer handover checkout.

```bash
a5_handover="$PWD/handover/agent-5"
a5_patch="$a5_handover/patches/0027-admin-home-artwork-confirmation.patch"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5_patch"
node --test --test-isolation=none "$a5_handover/dec17/home-artwork-recovery.test.cjs" \
  "$HOME_CONSUMER_ROOT/tests/home-category-dark-appearance.test.cjs"
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && bash "$a5_handover/scripts/admin-home-parity.sh")
```

The same patch applied cleanly by itself to Admin `4455c66c53c307940e18f6081ee9026f3f52fbbf` after Agent 2 integrated Wallet restriction receipts. On that Admin base and Consumer `afd595c3eb8495836fcb159acb0ce79dfd865b98`, 22 scoped paired checks, 199 Home parity checks and Admin TypeScript passed.

Agent 2 integrated the patch at Admin `9f476b6dcd36c3cf86fb29d53c026579ac7600bd` with a correction for browser user activation. The original candidate awaited Auth before opening the picker. The integrated code opens it during the original button press and still checks Auth before upload. Mounted Chromium verified the picker and unsupported-file rejection with zero writes. [Mounted evidence](../../agent-2/evidence/dec17-admin-home-artwork.json) · [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50075812946)
