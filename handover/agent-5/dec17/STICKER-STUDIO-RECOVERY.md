# Sticker Studio write confirmation

Consumer `2a168534aa9075593f187bb76c97ead538133856`. Tiss Admin `11899397750c6f3fa5348b8569856d30b2c0edaa`. [Patch 0025](../patches/0025-admin-sticker-studio-recovery.patch) is scoped to `StickerStudio.tsx` and its existing `stickerStudio.ts` service. No migration reservation.

| Pillar | Operation and authority |
| --- | --- |
| Consumer | The conversation picker reads the published catalogue. It preserves native emoji and keyboard paths. Stable interaction `WTX-SHARED-C-6324436f2026` sends a sticker and offers the existing personal favorite action. Sticker favorites and recents are user choices. |
| Business Space | Platform pack authoring remains in Content Studio. This patch adds no merchant write path and changes no conversation membership or message permissions. |
| Admin | Content Studio → Stickers & Emojis `WTX-CONTENT-SECTIONS-A-726379eb23df`. Existing Save Draft `WTX-CONTENT-A-9ef4bd64dae2-3`, Publish `WTX-CONTENT-A-9ef4bd64dae2-4` and Upload `WTX-CONTENT-A-9ef4bd64dae2-7`. Save confirms the exact draft and its parsed contents. Publish confirms the same ID as the current published version. Writes remain locked after an uncertain result until reload. Delayed confirmations and picker results stay bound to the current staff account and grants. |
| CMS and Supabase | `wantiss.stickers` uses the existing `en` catalogue, immutable installed artwork keys and `wantiss-cms-assets`. Draft edits use `content.manage:edit`, upload requires `content.assets:edit`, and the separate publication checks also enforce `content.publish:manage` and `content.assets:manage`. Pack names, labels and layout are presentation. Existing authenticated messaging authorization and artwork retention stay operational. The [dedicated SQL guard](../../../docs/stickers/sticker_guard.sql) is staged source. It was executed only in the disposable test database. |

`A5-STICKER-01` verifies confirmed writes, existing preview rendering, failed reads, permission or account changes, and retry. Five of six source checks fail on the unpatched editor and all six pass with patch 0025. `A5-STICKER-02` uses one synthetic artwork key across the staged PostgreSQL authority checks. The paired parser is byte-identical. The database test uses synthetic Storage metadata and a minimal message table. It exercises publication permission, failed publication rollback, picker readback, hiding a sticker for new sends, and retention of the prior message and asset. Actual file delivery, installed picker and editor interaction, and hosted SQL provenance remain acceptance dependencies. [Sanitized results](../evidence/sticker-studio-recovery.log)

Agent 2 integrated the candidate at Admin `93f8637626b3cd282d39cb61b2e5719ad1f10db6`. [Hosted Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50071501749) Agent 1 can confirm guard provenance and hosted authority without applying any migration. Agents 3 and 4 can replay the same light and dark preview and native picker flows with approved test artwork.

## Reproduction

Set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to the pinned detached checkouts with locked dependencies installed. Run from the Consumer checkout that contains this handover.

```bash
a5_handover="$PWD/handover/agent-5"
a5_patch="$a5_handover/patches/0025-admin-sticker-studio-recovery.patch"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_patch"
git -C "$TISS_ADMIN_ROOT" apply "$a5_patch"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none "$a5_handover/dec17/sticker-studio-recovery.test.cjs" \
  "$a5_handover/dec17/sticker-catalogue-authority.test.cjs" "$a5_handover/dec17/feature-palette-recovery.test.cjs"
(cd "$TISS_ADMIN_ROOT" && npm run typecheck && bash "$a5_handover/scripts/admin-home-parity.sh")
```
