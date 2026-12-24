# Shared sticker conversation in Business Space

Consumer `a4206cb9d43e15d03bd8f23c8f4b66d673051239`, Tiss Admin `e4959c62a76e1fd6b3f8071be0deb80500db98c7`. Both browser exports were built from the combined [December 24 candidates](../dec24/INTEGRATION.md) before the independent Stayz filter 0054. The historical unpatched Admin export `9c6d29b0f0e99dce6ff933faf2847df340887a2a` is retained as the import control. All eight current-pair scenarios passed.

`A5-STICKER-05` extends the [Sticker Studio browser lifecycle](STICKER-STUDIO-BROWSER.md) and [Buyer picker replay](STICKER-PICKER-GRID.md). The isolated thread `00000000-0000-4000-8000-000000000913` holds the original Ti Wi message and the Buyer's Mango reply. Its merchant is authorized through workspace ownership using the tracked conversation and message policies. The unrelated merchant owns its own workspace and separate thread. Both use the real B&P 2P login and workspace selection. The fixture adds scoped workspace and notification reads and the account mode and catalogue projection used by the mounted UI. Both current app paths use the tracked `wantiss_secure_messages_v2` history in the disposable database.

Business Space routes through Messages and the existing conversation picker. The shared tile uses `WTX-SHARED-C-6324436f2026` and the pack tabs use `WTX-SHARED-C-b59321fa81de`. Admin publication is the catalogue authority. Favorites and Recent remain local personal preferences. The merchant decodes the original image, sends exactly one Ti Wi reply, confirms Recent, favorites and removes the item via long press, and switches back to the normal composer with Unicode text. The favorite survives closing and reopening the picker. The Buyer then reads the same message IDs and the other workspace reads only its own thread. All operations use the disposable services. [Result](../evidence/sticker-merchant/service-report.json) · [Log](../evidence/sticker-merchant/service.log) · [Merchant view](../evidence/sticker-merchant/merchant-sticker-reply.png)

## Reproduce

The runner checkout must include the December 21 private history and quote migrations. Prepare the patched Consumer and Admin browser exports and the isolated services in [the paired replay](STICKER-PICKER-GRID.md). Set the existing runtime exports and run the same command with both verification flags.

```bash
WANTISS_STICKER_VERIFY_PICKER_SEND=1 WANTISS_STICKER_VERIFY_MERCHANT=1 \
  node handover/agent-5/dec21/sticker-studio-local.cjs --native-bin "$WANTISS_NATIVE_PG_BIN" \
  --storage --deno-bin "$WANTISS_STICKER_DENO_RUNNER" --report "$WANTISS_STICKER_OUTPUT/service-report.json"
```

The earlier `[wantiss-sticker-v1]` messages, sender IDs, hidden item, catalogue version and artwork keys come from the same run. Use the pinned images and fixture-only SQL described in the earlier handover. Approved artwork, installed devices and hosted activation remain open.
