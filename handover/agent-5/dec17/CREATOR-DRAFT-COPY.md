# Creator Work drafts presentation and recovery

Consumer `fa9e85bae400b9bdb64ab0440331e88f52f23b0d`. Tiss Admin `cef8f23ac75a450e88ae0d72179a66c9a43420c0`. [Consumer patch 0030](../patches/0030-consumer-creator-draft-copy-and-scope.patch) changes Work Drafts and its paired dictionary fields. [Admin patch 0031](../patches/0031-admin-creator-draft-copy-registry.patch) changes only the Account Studio copy registry. No migration reservation.

| Pillar | Current scope |
| --- | --- |
| Consumer | Creator Center → Drafts `WTX-PROFILE-PREVIEW-C-7fdbdbf1e1f3`. Retry, create, open and delete use existing interaction IDs `WTX-GENERAL-C-db53a89a2f49`, `WTX-GENERAL-C-32734a826ba3`, `WTX-GENERAL-C-43e0016dc701` and its `-2` entry. The current owner and active read revision govern which private rows can render. Failed reads stay distinct from an empty list. Delete rechecks Auth, serializes confirmations and refreshes after success before showing the new list. An unconfirmed deletion requires a new read before another action. |
| Business Space | Creator drafts have no vendor management operation. The merchant receives only the records of an authorized feature transaction through its dedicated path. |
| Admin | Account Studio exposes 12 copy fields for the Drafts title, create and delete controls, retry, fallback title, empty state, error messages and draft guidance. Draft contents and owner-only images remain under the Creator's permissions. |
| CMS and Supabase | `dictionary.account.social.workdrafts` uses the current publication lifecycle and locale fallback. It preserves the app's `zh-Hans` choice and the writer's `zh-CN` storage tag. The existing `wantiss_work_drafts_list` and version-bound `wantiss_remove_work_draft` govern private drafts. Captions, signed URLs, ownership, stored versions and the five-draft limit stay source-controlled. |

`A5-CREATOR-DRAFT-01` uses Agent 4's synthetic Creator ending `0501`, unrelated Buyer ending `0503` and draft ending `0511`. The UI fixture verifies current owner, failed read, delayed confirmation, duplicate tap and fresh read after deletion. The existing native PostgreSQL fixture independently verifies private draft and public Work visibility. The disposable CMS fixture verified draft privacy and exact published readback for English, Haitian Creole, French, Spanish and Simplified Chinese. Synthetic field values do not represent authored locale approval. [Agent 4 fixture IDs](../../agent-4/manifests/member-creator-fixtures.json) · [Sanitized results](../evidence/creator-draft-copy.log)

Agent 2 owns paired application integration. Agent 3 can check authored strings and the existing renderer in both appearances. Agent 4 can mount the same owner, unrelated Buyer and private draft. No report or moderation policy was added. The unresolved Creator report authority and installed acceptance remain open.

## Integrated Admin registry replay

Admin main `5fbca5fdace541729ee7b9becfd1c3f2655f77c6` contains the exact Account Studio registry from patch 0031. For the paired replay, use this clean Admin revision and apply only patch 0030 to Consumer `3a74ad6cc53cf969a7e36fe6bab86b79ca093832`. Fourteen focused and CMS checks, six existing disposable PostgreSQL Creator cases, both type checks and configured Consumer lint passed. Agent 2 integrated the Consumer change at `9a3513d613cc98a2904a60e66ea48aa870a65c6f` and verified the exact flow in mounted Chromium. [Controlled integration](../../agent-2/evidence/dec17-creator-drafts.json)

## Reproduction

Export `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to detached checkouts at the pinned revisions with dependencies installed. Run from the Consumer handover checkout.

```bash
a5_handover="$PWD/handover/agent-5"
a5_consumer="$a5_handover/patches/0030-consumer-creator-draft-copy-and-scope.patch"
a5_admin="$a5_handover/patches/0031-admin-creator-draft-copy-registry.patch"
git -C "$HOME_CONSUMER_ROOT" apply --check --whitespace=error "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply --check --whitespace=error "$a5_admin"
git -C "$HOME_CONSUMER_ROOT" apply "$a5_consumer"
git -C "$TISS_ADMIN_ROOT" apply "$a5_admin"
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none "$a5_handover/dec17/creator-draft-copy.test.cjs" \
  "$a5_handover/dec17/cms-publication.test.cjs"
(cd "$HOME_CONSUMER_ROOT" && ./node_modules/.bin/tsc --noEmit && npm run lint)
(cd "$TISS_ADMIN_ROOT" && npm run typecheck)
```

For Agent 4's fixture, set `WANTISS_NATIVE_PG_BIN` and `WANTISS_PG_CLIENT` to local PostgreSQL 17.6 binaries and the resolved `pg` package directory, respectively. From the handover checkout run `WANTISS_CONSUMER_ROOT="$HOME_CONSUMER_ROOT" node --test handover/agent-4/scripts/member-creator.native.test.cjs`.
