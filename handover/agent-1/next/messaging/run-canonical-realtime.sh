#!/usr/bin/env bash
set -euo pipefail
: "${WANTISS_CONSUMER_ROOT:?Point to the isolated Consumer checkout with installed dependencies}"
: "${WANTISS_MESSAGING_CAPTURE:?Export the authorized schema-only JSON array using capture-messaging-rpcs.sql}"
delivery="$WANTISS_CONSUMER_ROOT/handover/agent-1/delivery3"
node --test "$delivery/tests/private-inbox.websocket.test.cjs"
