# Goodies five-language review — 29 November 2026

The owner requested manual assistant translation and reviewed status for **English (`en`), French (`fr`), Haitian Creole (`ht`), Spanish (`es`) and Simplified Chinese (`zh-Hans`)**, superseding the earlier English fallback requirement for unfinished Creole. The earlier instruction to publish translations without waiting for a separate approval remains applicable. FAQ answers and legal approval remain deferred.

## Result

- **PASS:** 1,804 distinct English source strings reviewed against the existing prepared copy. Missing Creole authored by the assistant; existing French, Spanish and Chinese wording corrected where needed. English source wording and brand names retained except for the 24 repaired notification bodies. “Home” has a separate address-context translation.
- **PASS:** 2,104 CMS text fields carry all five reviewed values: 10,520 language lookups. This includes 411 vendor labels and 71 notification templates. The customer bundle also has 136 reviewed fallback strings.
- **PASS:** Version **10**, ID `2d163f9f-fc9c-4d4f-987f-a72bb9c7efbc`, published at `2026-11-29T02:34:45.562767Z`. The single English record contains the nested translations; it has 2,092 labels. One missing, already registered checkout eligibility label was included.
- **PASS:** Exact database draft readback matched the locally validated candidate before publication. Both `wantiss-cms-public` GET and the consumer's `wantiss-public-content` POST return version 10 and all 10,520 reviewed values unchanged. Dynamic operational coupon projection remains owned by the existing backend.
- **PASS:** Placeholder multiplicity, fees, assets, operational settings, legal documents and deferred fields preserved. Old versions 6 and 7 remain archived with their original payload hashes. Version 7's six Spanish review flags are included in the new version. Existing archived version 8 is preserved.
- **PASS:** Focused translation, customer CMS, vendor localization and admin CMS checks; both application type checks and customer lint. The admin's generated phone preview is synchronized with customer source.
- **NOT VERIFIED:** Native-speaker sign-off, every installed phone layout, physical push delivery and publish-to-installed-device reload. These are separate from the completed editorial and public transport checks.

The final version repairs **24 notification bodies** that previously passed English server sentences through `{details}`. The existing notification catalogue now supplies owned, translated templates. Cancellation notices direct users to the order’s actual payment/refund state; they do not invent a refund result. Order codes, reasons and financial details remain on their existing authorized detail screens. No backend order/payment function changed. New notifications use these templates; previously stored notifications and user-authored messages were not rewritten. The intermediate version 9 remains archived.

## Review provenance

`s: reviewed` is the existing CMS eligibility flag. Each updated entry records `review_method: assistant` and `human_reviewed: false`. This is an assistant review authorized by the owner, **not human or native-speaker approval**, including for Haitian Creole. The existing runtime continues to reject future unreviewed CMS locale values and fall back to eligible English. No authorization or publication guard was weakened for this update.

The administrative operation used the existing save, publish and archive functions on behalf of the verified active owner, with explicit assistant-review audit entries. No user, role, permission, schema, financial record or secret was created or changed. A history precondition initially stopped the operation before any write because an older archived version existed; it was inspected and included in the reconciled history check before proceeding.

## Exclusions

`coverage.json` records 24 unchanged fields: five unfinished FAQ answers, two intentionally blank subtitles and 17 historical demo/preview copy fields. Legal body labels and legal policy records are also unchanged. Translating or reviewing the current interface does not approve placeholder help, create legal policies, reactivate old demo workflows, translate merchant-owned listings, or translate other Wantiss features. The admin application's operational chrome remains in its existing language architecture.

## Reproduction and recovery

`reviewed-copy.json` is the reviewed source-to-locale corpus. `scripts/goodies-reviewed-translations.cjs` prepares a translation-only payload using the existing field enumeration and checks placeholder and non-text invariants. The published version 6 payload plus current registered catalogues form the recorded source; source, corpus and candidate SHA-256 values are in `verification.json`. Private working snapshots were retained locally; no full database export was performed.

`publication.json` records public transport verification. To revert text later, create a new draft from an archived content version through the existing editor and publish it with authorized access; the CMS lifecycle carries forward current live fees. Do not rewrite an archived financial configuration or delete audit history. No rollback was needed.

No Wantiss application, OTA update or store release was deployed.
