# Canonical private inbox verification

The existing private inbox migration, unread count and expected-owner overload were exercised together with the canonical hosted secure message and mark-read definitions. The scope is disposable PostgreSQL, actual GoTrue, PostgREST and Realtime on an internal Docker network. Four independent GoTrue sessions include two sessions for one account, a group peer and an unrelated account. Policies in the test reproduce the observed group cursor row scope and friend receipt column boundary. Only opaque refresh events cross WebSockets.

Run the [authorized read-only RPC query](capture-messaging-rpcs.sql) and save just its JSON array in a private file. From the Consumer checkout with its pinned dependencies installed, run:

```bash
WANTISS_CONSUMER_ROOT="$PWD" WANTISS_MESSAGING_CAPTURE=/path/to/authorized-private-capture.json \
  bash handover/agent-1/next/messaging/run-canonical-realtime.sh
```

Database readback verified that the cursor changed the unread state for both sessions. Duplicate cursor upserts produced no additional event. A group peer, an unrelated account and the anonymous role could not subscribe to the owner's private topic, and the public topic received no private event. A peer could neither write the owner's cursor nor read it. Removing group and merchant membership immediately denied the matching RPC read, and the former group member could not update its old cursor. The secure friend RPC honored the peer's receipt preference while direct receipt-column reads were denied. Rollback removed the broadcast and kept the underlying cursor write and unread RPC working.

Agent 2 retains the [current inbox client patch](../../dec14/inbox-readstate-service.v2.patch), exact migration reservations and installed-app verification. The SQL order is existing secure-message and cursor policies, [group count](../../delivery3/group-unread-counts.unversioned.sql), [expected-owner check](../../dec14/group-unread-owner-bind.sql) and [private broadcast](../../delivery3/private-inbox-refresh.unversioned.sql). Preserve the no-argument unread RPC for older authorized clients. This batch did not test the mounted client or a production Realtime setting. [Sanitized results](../../evidence/next-canonical-realtime.log)
