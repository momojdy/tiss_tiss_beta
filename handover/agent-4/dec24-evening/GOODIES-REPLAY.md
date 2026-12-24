# Goodies order lifecycle replay

Admin `52ef0ecd16cb8113d57ad92cd8522d95ca8c570e` records a prior mounted readback in its README. That commit contains two documentation changes and gives no link to the primary order receipts. Its validation workflow confirms the permissions, CMS and settlement step. The independently executed browser receipt opens Admin Orders, Buyer active and past orders, and the Business Space All orders filter in a fresh local run. All three received the same nine UUIDs from PostgREST after real role sign-in. Admin also displays the expected status and total for every order. The SKU check uses the same PostgreSQL order and the fixture product UUID. The nine fixture IDs reuse the tracked catalogue, with three pickup, three platform courier and three own driver examples. New local order UUIDs are checked within each replay.

## Run with the current disposable services

Build paired offline Expo exports using the exact revisions in [the checkpoint](README.md) and [the established settings](../dec24/reproduce-browser.md). Use synthetic configuration only and let the mounted runner intercept browser requests. It forwards scoped requests to the disposable Auth and REST endpoints and uses a browser proxy to deny external traffic. The first combined run found a Buyer Orders label without a button role and a missing membership projection in the reduced database. The test locator now uses visible text. The local fixture adds the Business Space relationship and scoped reads needed by the actual workspace. Pay and refund cases use the existing synthetic Wallet and local simulation. The older 12 Builder fixtures remain available separately.

The standard runner accepts an optional hook inserted just before recovery, while the same database and users are alive. A small-volume executor can use the pinned stand-alone GoTrue and PostgREST fallback. It retains the stock catalogue creation and role assertions with the database on a private Unix socket and all HTTP traffic on loopback. The default native run executes the existing isolated operational suite. With a browser hook, it executes only the existing canonical nine and the paired browser checks. Physical database recovery is skipped in the native mode. The standard Docker path continues to use its own recovery suite.

```sh
# Start from the delivery repository. Set WANTISS_NATIVE_PG_BIN as in the earlier checkpoint.
export WANTISS_EVENING_CONSUMER=/absolute/path/to/isolated/consumer
export WANTISS_EVENING_SERVICES=/absolute/path/to/disposable/service-bin
python3 handover/agent-4/dec24-evening/extract-services.py "$WANTISS_EVENING_SERVICES"

node handover/agent-4/dec24-evening/replay-goodies.cjs \
  --native-bin "$WANTISS_NATIVE_PG_BIN" --report "$LOCAL_OUTPUT/goodies-api.json"

export WANTISS_EVENING_ORDER_HOOK="$PWD/handover/agent-4/dec24-evening/goodies-order-pair.cjs"
export WANTISS_EVENING_ADMIN_EXPORT=/absolute/path/to/admin/export
export WANTISS_EVENING_CONSUMER_EXPORT=/absolute/path/to/consumer/export
export WANTISS_EVENING_GOODIES_OUTPUT="$LOCAL_OUTPUT/mounted"
node handover/agent-4/dec24-evening/replay-goodies.cjs \
  --native-bin "$WANTISS_NATIVE_PG_BIN" --report "$LOCAL_OUTPUT/goodies-mounted.json"
```

The public OCI manifests and downloaded layers are digest-checked. The native transport also checks the executable digests and binds Auth and PostgREST to loopback. PostgreSQL 17.6 runs from the existing native tool directory. Use scratch space with capacity for the database. Docker VFS failed with ENOSPC in this executor. The native fallback uses no Docker image creation or mounted host daemon.

[Fresh 36-case API run](evidence/goodies-local-api.log) · [Same nine canonical IDs](evidence/goodies-paired-canonical-readback.json) · [Three-role browser log](evidence/goodies-paired-mounted.log)

Mounted order creation, scheduled checkout, Group and Shared Bill, Help-pay, payment recovery, moderation and settlement actions are still distinct gates. The current API results certify their recorded backend assertions. The browser pair certifies mounted readback. Running the same command with `WANTISS_EVENING_COURIER=1` uses the mounted courier controls in place of the API courier transitions for the three platform-courier fixtures. The mounted courier acknowledged, picked up and delivered all three. The exact changed order UUIDs were read from the same fixture in Buyer, Business Space and Admin. A separate unrelated courier reached the confirmed empty state before the first pickup. All three completion checks and the cross-role readback exited 0. [Courier transitions](evidence/goodies-courier-paired.json) · [Exact mounted role readback](evidence/goodies-courier-role-readback.json)

Set both `WANTISS_EVENING_MERCHANT=1` and `WANTISS_EVENING_COURIER=1` to reproduce the combined operational run. The three pickup orders move through the real Business Space response queue. The three platform-courier orders use the courier screen. The test forwards only the expected transition RPCs for the exact synthetic order. After those transitions, all three reader roles match the nine canonical UUIDs. [Combined readbacks and screenshots](evidence/goodies-operational)

Preserve the nine fixture IDs when adding the remaining UI paths.
