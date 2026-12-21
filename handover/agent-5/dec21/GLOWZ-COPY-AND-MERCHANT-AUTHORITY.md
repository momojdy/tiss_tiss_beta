# Glowz Explore and Bookings copy

Consumer `e68d7e9da019aa74d7cd376d4620ff474d30856a` and Admin `9c6d29b0f0e99dce6ff933faf2847df340887a2a`. Apply [Consumer patch 0047](../patches/0047-consumer-glowz-explore-and-bookings-copy.patch) and [Admin patch 0048](../patches/0048-admin-glowz-copy-registry.patch) as a pair. Agent 2 owns source integration. There is no migration or new CMS storage contract.

Account Studio exposes 31 existing Explore and Bookings labels under **Content → Dictionary → Screen copy → Features**. The editor uses the existing preview, locale, draft and publication path. The screen still uses its prior English source labels when a field has no applicable published or built-in translation. Simplified Chinese reads published `zh-CN` fields and retains the existing `zh-Hans` reference fallback. The test translations are synthetic. Authored translations and native device acceptance remain open. The change does not make provider names, treatment catalogue values, pricing, availability, booking state or waitlist membership editable in CMS.

| Consumer capability and stable IDs | Business Space path and gaps | Admin, CMS and backend authority |
| --- | --- | --- |
| Explore search/results `WTX-GLOWZ-TABS-C-080205c308e2`, `WTX-GLOWZ-C-e8d0ef2b1e87`, `WTX-GLOWZ-C-7a1d600d4890` | Existing Add a treatment form captures service name, category, price, media and times through the legacy listing wizard. There is no verified Glowz provider-to-service publication readback in the Buyer catalogue. | `dictionary.account.glowz.explore` covers controls and empty states. The current Buyer search reads sample data. Actual provider, service, review and visibility IDs require an approved operational contract. |
| Booking history and waitlist `WTX-GLOWZ-TABS-C-3608010c424f`, `WTX-GLOWZ-C-913977322cf6`, `WTX-GLOWZ-C-d015e5d88e68` | Existing treatment form records hours, staff count and buffer. It supplies no verified provider calendar identity, staff assignment, waitlist readback or appointment operations for the same booking. | `dictionary.account.glowz.bookings` covers labels and empty states. Booking and waitlist IDs still come from the current sample store. The candidate leaves tab keys, provider identities and actions intact. |
| Provider profile and booking flow `WTX-GLOWZ-C-f9ba3c061572`, `WTX-GLOWZ-C-c3caefc547d3`, `WTX-GLOWZ-C-5d95d4d304ba` | The legacy Gatherz/Glowz listing wizard is separate from the current Buyer repositories. The generic `create_draft`, `set_draft_stock` and `publish_listing` calls do not establish a provider or calendar contract. | Keep booking, rescheduling, cancellation, deposits, refunds and publication decisions under an approved server authority. Agent 1's catalog found no named Glowz relations, routines or buckets. Shared contracts under other names remain possible. [Backend evidence](../../agent-1/dec21/README.md#wp-21-glowz-persistence) |

Agent 1 and the founder need to confirm whether a treatment and calendar belong to the approved Business Space workspace or to an explicitly delegated provider identity. Workspace ownership reuses business admission and membership checks. Delegation also requires a confirmed provider-to-workspace link, role grant and transfer/revocation rules. In either case, eligibility must be enforced by the owning server before staff verification, publication or booking can be treated as operational. The fixture for the next stage needs stable workspace, service, provider, schedule and booking IDs plus a foreign workspace and revoked grant. The public prototype booking `GLZ-4821` in this copy checkpoint is suitable only for rendering.

## Reproduction

Apply each patch with `git apply --check --whitespace=error` first. Set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to the patched detached checkouts, `WANTISS_PGLITE_MODULE` to the local PGlite 0.3.14 package, and `WANTISS_GLOWZ_PUBLISHED_FIXTURE` to a writable JSON path. Use the isolated browser setup in [the paired web replay](STAYZ-MOUNTED-CROSS-ROLE.md) with these checkouts. Run from the delivery checkout.

```bash
node --test --test-isolation=none --test-reporter=tap \
  handover/agent-5/dec17/cms-publication.test.cjs handover/agent-5/dec17/account-studio-scope.test.cjs
(cd "$HOME_CONSUMER_ROOT" && node --test --test-isolation=none tests/account-me-language.test.mjs && ./node_modules/.bin/tsc --noEmit)
(cd "$TISS_ADMIN_ROOT" && npm run typecheck)
CHROMIUM=/usr/bin/chromium node handover/agent-5/dec21/glowz-cms-mounted.cjs \
  "$WANTISS_CONSUMER_EXPORT" "$WANTISS_ADMIN_EXPORT" "$WANTISS_GLOWZ_PUBLISHED_FIXTURE" "$WANTISS_GLOWZ_OUTPUT"
```

`A5-GLOWZ-COPY-01` stages and reads back both dictionaries in five storage locales using the tracked CMS routines and scoped actors. It verifies draft privacy, editor publication denial, exact anonymous published readback and two transaction rollbacks. `A5-GLOWZ-COPY-02` feeds those exact published rows to mounted Expo apps through an isolated fixture transport. No hosted CMS changes or payment actions are part of this batch.

Twenty-one CMS and editor checks, five account locale checks, 15 Admin Home and Stayz test files, both type checks, targeted Glowz lint and both Expo web exports passed. Chromium displayed the published French and Simplified Chinese rows and English source fallback in Buyer. Admin displayed the same published French rows for each screen. [Lifecycle and permissions](../evidence/glowz-cms/lifecycle.tap) · [Mounted result](../evidence/glowz-cms/mounted.json) · [Admin preview](../evidence/glowz-cms/admin-glowz-explore-fr.png) · [Buyer French](../evidence/glowz-cms/buyer-explore-fr.png) · [Buyer Simplified Chinese](../evidence/glowz-cms/buyer-explore-zh-CN.png)
