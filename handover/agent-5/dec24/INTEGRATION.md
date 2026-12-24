# December 24 integration checkpoint

Consumer `a4206cb9d43e15d03bd8f23c8f4b66d673051239`, Tiss Admin `e4959c62a76e1fd6b3f8071be0deb80500db98c7`. The Consumer application source and lockfile are identical to the requested `635d7503df30b939b0768f5e6e9dd99b6c46fb50` baseline. Latest source was fetched before testing. Agent 2 owns application integration and records the resulting revisions.

Later Admin integration reconciled 0048 at `589e20a0047d714260178d87be93667c108ff91e` and 0050 at `a1281fb373c0f5c06f3f24e63dac4a3000635554`. Both reverse-apply on Admin `185fc8c905e037b097d655f5b2be6bb4165a1914`. [Current hosted Admin validation passed](https://github.com/momojdy/tiss-admin/actions/runs/51522031211). Consumer 0047 and 0051 still await source integration. Admin 0053 subsequently integrated at `8bb87a0f16baaab74ca74ee7aef047e8dc5ce0a9`. [Current receipt and locale follow-up](MESSAGE-REPORTS.md#december-24-integration-and-staff-locales) The table below retains the local receipts on the original pair.

## Verified integration series

| Order | Repo | Patch | Current result |
| --- | --- | --- | --- |
| 1 | Consumer | [0036 Published Works](../patches/0036-consumer-published-works-scope.patch) + [0052 locale fallback](../patches/0052-consumer-published-works-loading-locales.patch) | 0036 applies unchanged. Its managed loading label failed the existing Simplified Chinese fallback guard. 0052 adds French, Haitian Creole, Spanish and Simplified Chinese fallback for the one missing label. Pair with already integrated Admin 0037. |
| 2 | Consumer | [0042 General importer jobs](../patches/0042-consumer-general-import-job-confirmation.patch) | Applies unchanged. The helper and managed-copy row are absent from current main. Pair with already integrated Admin 0043. |
| 3 | Consumer | [0046 Stayz unchanged edit](../patches/0046-consumer-stayz-preserve-unchanged-property.patch) | Applies unchanged. Keeps the exact paused record version on unchanged Close and Next. Agent 4 independently reproduced the main failure and verified the mounted candidate on the same property. [Independent replay](../../agent-4/dec24/evidence/stayz-0046-candidate.log) |
| 4 | Consumer and Admin | [0047](../patches/0047-consumer-glowz-explore-and-bookings-copy.patch) + [0048](../patches/0048-admin-glowz-copy-registry.patch) | Both apply unchanged. These are managed presentation changes. The [Agent 3 Glowz booking accessibility candidate](../../agent-3/patches/0046-glowz-booking-choice-state.patch) stays in its presentation scope. |
| 5 | Consumer | [0049 Gatherz organizer report](../patches/0049-consumer-gatherz-organizer-read-and-report.patch) | Applies unchanged. Uses the existing local report action. Durable organizer ownership, ticket inventory, attendance and moderation still need authoritative contracts. |
| 6 | Admin and Consumer | [0050](../patches/0050-admin-sticker-studio-browser.patch) + [0051](../patches/0051-consumer-sticker-picker-grid-width.patch) | Both apply unchanged. Leave shared keyboard, messaging and native acceptance with their current owners. The [current paired browser and service replay](../dec21/STICKER-MERCHANT-READBACK.md) passed all eight scenarios. |
| 7 | Admin | [0053 Message Reports staff scope](../patches/0053-admin-message-reports-staff-scope.patch) | Refreshes the actual queue scope after an account switch or restored read grant. Fixed-state operations and backend receipt shape are unchanged. See [staff and privacy checks](MESSAGE-REPORTS.md). |
| 8 | Consumer | [0054 Stayz property state filters](../patches/0054-consumer-stayz-property-state-filters.patch) | Separates rejected properties and shows an archived filter only where the current workspace returned archived rows. Listing status stays canonical and this adds no archive mutation. |

All eight prior patches passed Git’s forward check with reverse application unavailable. Both combined trees apply the recorded series, pass TypeScript and have clean diff checks. Consumer configured lint passed. The focused combined run passed 72 Consumer tests, 26 Admin tests with two paired-source skips, and 43 handover tests. [Sanitized results](../evidence/dec24-reconciliation/)

Agent 2, please acknowledge retrieval of these actual files and record the source integration commit and tests per batch. Reservation request is limited to the patch paths above. The new work touches the Consumer Published Works fallback in `src/lib/profileExtraText.ts`, the Stayz filter in `BusinessSpaceMarketplaceScreens.tsx` and its existing test, and Admin `MessageReports.tsx` and its existing test. Agent 1 owns authority and migrations. Agent 3 owns shared visual, keyboard and Glowz accessibility paths. Agent 4 retains independent exact-revision and native verification. No migration reservation is requested.

Current base [Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50860050638) and Consumer's [Message interaction validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50859345295) and [Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50859345476) passed on the refreshed application sources. The base [Android preview OTA](https://github.com/momojdy/tiss_tiss_beta/actions/runs/50859345141) failed. This delivery does not use that OTA as native evidence. The combined checks above are from the isolated candidates.

## Reproduce locally

From Consumer main, set `HOME_CONSUMER_ROOT` and `TISS_ADMIN_ROOT` to clean detached checkouts of the recorded bases. Use locked dependencies. Run `bash handover/agent-5/dec24/verify-deliveries.sh --apply` to check and apply the series only to the isolated checkouts. `--check` leaves files untouched.

```bash
(
  cd "$HOME_CONSUMER_ROOT"
  node --test --test-isolation=none tests/{stayz-vendor-discovery-status,stayz-buyer-discovery,general-import-phase2,general-import-phase3,general-import-phase4-8,message-interactions,message-interactions-voice}.test.cjs tests/account-me-language.test.mjs
  ./node_modules/.bin/tsc --noEmit
  npm run lint
)
(
  cd "$TISS_ADMIN_ROOT"
  node --test --test-isolation=none tests/{cms,message-reports,admin-keyboard-viewport}.test.cjs
  npm run typecheck
)
export WANTISS_PGLITE_MODULE="$TISS_ADMIN_ROOT/node_modules/@electric-sql/pglite"
node --test --test-isolation=none \
  handover/agent-5/dec17/{published-works-scope,sticker-studio-recovery,sticker-catalogue-authority,cms-publication,account-studio-scope}.test.cjs \
  handover/agent-5/dec21/{gatherz-organizer-state,general-import-jobs,general-import-jobs-sql}.test.cjs
(cd handover/agent-5 && sha256sum -c SHA256SUMS)
```

## Integration dependencies

- Stayz uses the property/workspace adapter and current property version. Agent 1’s manager/reviewer and booking-deadline candidates are separated. Apply the manager lock first in isolated services after verifying the actual Stayz adapter signatures and provenance. Then reuse the nine properties for resubmission, rejection and publication. Archive, calendar and reservation access require their own scoped authority and fixtures.
- General importer merchant status and its exact job reference precede broader Marketplace operational checks. Keep supplier source, revised retail inventory, review grant and customer visibility distinct. Preserve dedicated General and Goodies authorities.
- Glowz authoring requires confirmed provider-to-workspace identity, authorized staff assignment and shared calendar and appointment ownership. The founder must approve workspace-owned providers or separately authorized provider identities linked to the workspace. The choice governs who can grant staff access and change availability. The account-persistence and presentation candidates remain independent. [Backend inputs](../../agent-1/dec24/README.md#wp-21-and-wp-22-internal-checks)
- Gatherz organizer reporting does not establish a ticket or event moderation authority. For organizer ownership, the same choice governs who approves publication, inventory and attendance. Existing local flows keep their approved scope. Transfer, refund, admission and settlement require explicit decisions.
- Sticker collection IDs, old asset keys and the private reference lifecycle remain preserved. Authored Ti Wi and Mango PNGs and hosted publication still require separate authorization. Native picking and phone-keyboard acceptance remain open.
