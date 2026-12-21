# Sticker picker grid width

Consumer `e1eacf060bdbb603ffafdacee66782c4a8829500`, paired Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. [Consumer patch 0051](../patches/0051-consumer-sticker-picker-grid-width.patch) changes one style in `WantissStickerPicker.tsx`, shared by Buyer and Business Space messaging. Agent 2 owns integration. No CMS registry or migration changes.

Chromium converted the previous `flex: 0` style to a zero flex basis. Each button measured zero pixels wide even though its parent measured 310 or 380 pixels. The picker now uses each collection's existing percentage width and prevents shrinking. The mounted controls measured 62 pixels at a 320-pixel viewport and 76 pixels at a 390-pixel viewport. Both sizes showed five nonoverlapping columns, reached a fifth row in the 23-item Ti Wi fixture, and switched to the separate Mango collection. The existing send, recent and favorite actions keep their current state and permission checks.

The paired Chromium run tapped a visible Mango sticker and verified exactly one new message in the same isolated conversation. The buyer decoded that message and found its sticker in Recent. The previous Ti Wi message still decoded and the hidden sticker remained absent from the picker. The same run passed Admin import, publication, hiding and restore. Consumer TypeScript passed. Targeted lint reported the same five existing warnings and zero errors on base and candidate. [Baseline geometry](../evidence/sticker-picker-grid/layout-before.json) · [Candidate geometry](../evidence/sticker-picker-grid/layout-after.json) · [Paired service report](../evidence/sticker-picker-grid/service-report.json) · [Mounted Consumer](../evidence/sticker-picker-grid/consumer-sticker-send.png)

`A5-STICKER-04` covers the mounted shared picker tabs `WTX-SHARED-C-b59321fa81de` and tiles `WTX-SHARED-C-6324436f2026`. The approved catalogue remains authoritative for columns, asset IDs, order and hidden items. The earlier [paired Studio replay](STICKER-STUDIO-BROWSER.md) provides the staged publication, retention and restore checks reused here. The scope does not include hosted activation or approval of artwork. Native picker and a mounted Business Space conversation remain separate acceptance work.

## Reproduce

Use the detached Consumer checkout above and the offline Expo export setup in [the mounted replay](STAYZ-MOUNTED-CROSS-ROLE.md). Export before and after applying patch 0051. The recorded baseline export at `ce7eaf3a130b68dc85f1a4c36cc2b34e83a3f482` has the same Consumer application and dependency files. Set `WANTISS_STICKER_CONSUMER_BASELINE`, `WANTISS_STICKER_CONSUMER_EXPORT`, `WANTISS_STICKER_OUTPUT` and the other local runtime paths from the Sticker Studio replay.

```bash
CHROMIUM=/usr/bin/chromium node handover/agent-5/dec21/sticker-picker-layout.cjs \
  "$WANTISS_STICKER_CONSUMER_BASELINE" "$WANTISS_STICKER_OUTPUT/layout-before.json" baseline
CHROMIUM=/usr/bin/chromium node handover/agent-5/dec21/sticker-picker-layout.cjs \
  "$WANTISS_STICKER_CONSUMER_EXPORT" "$WANTISS_STICKER_OUTPUT/layout-after.json" candidate
WANTISS_STICKER_VERIFY_PICKER_SEND=1 node handover/agent-5/dec21/sticker-studio-local.cjs \
  --native-bin "$WANTISS_NATIVE_PG_BIN" --storage --deno-bin "$WANTISS_STICKER_DENO_RUNNER" \
  --report "$WANTISS_STICKER_OUTPUT/service-report.json"
```

Use Admin patch 0050 for the candidate Admin export. The geometry test uses synthetic catalogue rows to check sizing. The paired fixture uses actual isolated Storage and PostgREST, with a scoped synthetic Buyer shell, to check that the selected body reaches the same conversation. Existing released artwork has separate acceptance.
