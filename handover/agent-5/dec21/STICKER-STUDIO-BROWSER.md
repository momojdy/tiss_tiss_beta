# Sticker Studio browser import and lifecycle

Consumer reference `e19d47085f9500e527dcd743370269220798077b`, Tiss Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. The recorded Consumer export was built from `ce7eaf3a130b68dc85f1a4c36cc2b34e83a3f482`. Its application source and dependencies match the reference revision. [Admin patch 0050](../patches/0050-admin-sticker-studio-browser.patch) changes the picker reader and existing confirmation controls. Agent 2 owns integration. No Consumer patch or migration belongs to this batch.

Chromium previously accepted the file picker selection but failed while reading it through Expo's native file API. It also opened no publication confirmation on web. The picker now reads the browser's returned `File` and retains the existing native cache file path. It releases transient browser object URLs and uses the same size, format, PNG transparency and scope checks. On web, publish, restore, remove and discard use Admin's existing form sheet. Native retains the existing alerts. Confirmed writes still use the established permissions and exact publication readback.

| Surface | Current boundary |
| --- | --- |
| Admin `WTX-CONTENT-SECTIONS-A-726379eb23df`, upload `WTX-CONTENT-A-9ef4bd64dae2-7`, publish `WTX-CONTENT-A-9ef4bd64dae2-4` | The existing Content Studio edits two independent Ti Wi and Mango packs, five items per row by default. Collection labels, display order and hiding use `wantiss.stickers` in the existing CMS. Upload requires `content.assets:edit`. Publication requires the existing content and asset grants. |
| Consumer and Business Space `WTX-SHARED-C-b59321fa81de`, `WTX-SHARED-C-6324436f2026` | The shared picker reads `wantiss_sticker_catalogue`, filters hidden items and stores recents and favorites for the current user. The old message body keeps its immutable artwork key. Both roles still depend on their existing conversation authority. |
| Supabase and delivery | The staged sticker guard validates private Storage metadata, enforces version-bound publication, and blocks new messages using hidden stickers. The public content handler can resolve the immutable bytes of a previously published sticker. The read-only hosted probe found the asset registration routine and did not find the two sticker RPCs or the two exact retention and send guard triggers. Agent 1 and Agent 2 must reconcile rollout. No hosted writes were made. |

The fixture generates seven 512 × 512 transparent geometric PNGs. These are synthetic verification assets. Approved Ti Wi and Mango artwork and installed picker acceptance remain open. No live catalogue was published.

The mounted Admin uploaded six Ti Wi and one Mango sticker, confirmed two rows at five per row, reordered an item, and published version 3. The real local Edge handler returned the identical PNG bytes. After Admin hid an item, the prior message and artwork still resolved, a new send was denied, and an unrelated account received no message rows. The mounted Consumer conversation decoded the old image and omitted the hidden item from the picker data. The available Ti Wi and Mango buttons had no visible layout in Chromium at 390 pixels. The Browser test records both visibility results separately from the verified lifecycle. Admin restored the original order and visibility as version 5 using the web confirmation. Eight focused editor and SQL checks and Admin TypeScript passed. [Service scenarios](../evidence/sticker-studio-browser/service-report.json) · [Focused checks](../evidence/sticker-studio-browser/regression.tap) · [Admin publication](../evidence/sticker-studio-browser/sticker-studio-published.png) · [Consumer layout issue](../evidence/sticker-studio-browser/consumer-sticker-picker-blocker.png) · [Hosted metadata](../evidence/sticker-studio-browser/hosted-contract.json)

[Consumer patch 0051](STICKER-PICKER-GRID.md) addresses the web layout issue found in this replay.

## Reproduce

Check out the exact pair, apply 0050 to the detached Admin candidate and use the offline browser exports described in [the mounted replay](STAYZ-MOUNTED-CROSS-ROLE.md). Keep one unpatched Admin export alongside the candidate and Consumer exports. The local service runner uses the repository's pinned image digests, PostgreSQL 17.6 and a local `pg` package. The handover runner adds Sticker Studio schema setup and scenarios, then uses the existing cleanup path.

Set `WANTISS_STICKER_BASELINE_EXPORT`, `WANTISS_STICKER_ADMIN_EXPORT`, `WANTISS_STICKER_CONSUMER_EXPORT`, `WANTISS_STICKER_OUTPUT`, `WANTISS_NATIVE_PG_BIN` and `CHROMIUM`. Ensure the local `pg` and Playwright packages resolve from the delivery checkout. Pre-cache the repository's public CMS handler with Deno 2.6.8. Set `WANTISS_STICKER_DENO_RUNNER` to the Deno binary when JSR is reachable. The recorded run used the [included wrapper](sticker-deno-local.sh) with the Deno executable in `WANTISS_STICKER_DENO` and a local map for the unavailable type-only JSR declaration. The existing handler runs through its original source and reads only disposable services over loopback. Use `DENO_TLS_CA_STORE=system` where the executor uses a managed certificate store.

```bash
"$WANTISS_STICKER_DENO_RUNNER" cache --config supabase/functions/deno.json supabase/functions/wantiss-public-content/index.ts
node handover/agent-5/dec21/sticker-studio-local.cjs --native-bin "$WANTISS_NATIVE_PG_BIN" \
  --storage --deno-bin "$WANTISS_STICKER_DENO_RUNNER" --report "$WANTISS_STICKER_OUTPUT/service-report.json"
node --test --test-isolation=none handover/agent-5/dec17/sticker-studio-recovery.test.cjs \
  handover/agent-5/dec17/sticker-catalogue-authority.test.cjs
```

Set `TISS_ADMIN_ROOT`, `HOME_CONSUMER_ROOT` and `WANTISS_PGLITE_MODULE` for the final command. `A5-STICKER-03` uses separate staff and Buyer identities, private Storage and the existing staged publication and message guards. The synthetic conversation `00000000-0000-4000-8000-000000000913` uses participant-scoped fixture reads. The mounted Consumer shell uses synthetic authentication and passes the exact message bodies, catalogue rows and public artwork from the disposable services. Native devices and hosted conversation contracts retain their own acceptance criteria.
