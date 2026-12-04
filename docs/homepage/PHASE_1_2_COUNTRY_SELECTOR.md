# Phase 1.2 — Country-only marketplace selector interface

Date: 2026-12-05 (Asia/Manila). Scope: build the presentation only. Founder approved country-only selection in Phase 1.1 and expressly requested Phase 1.2 only. No approved supported-country list, default, release or market preference exists in this package. Follow [Phase 1.1](PHASE_1_1_COUNTRY_ENTRY.md), [0.6 data architecture](PHASE_0_6_SHARED_DATA_ARCHITECTURE.md), [0.7 release architecture](PHASE_0_7_FEATURE_RELEASE_ARCHITECTURE.md), NAV-01 and the permanent cross-workspace implementation rule.

## Coordinated changes

| Surface | Implementation / deliberate no-change disposition |
| --- | --- |
| Consumer | [0478c44](https://github.com/momojdy/tiss_tiss_beta/commit/0478c444a724b508279f2d3bd62b9a527288d6c0): replaced the entry notice's implementation with MarketCountrySelector, retaining MarketEntryNotice as an alias. Existing root, location pin, host callbacks, Home state and stylesheet untouched; entry is still the same centered Modal with original title, accent, width, padding, close control and fade animation. The new panel height bound and scrollable accessible radio rows are limited to the selector. |
| Tiss Admin | [984485b](https://github.com/momojdy/tiss-admin/commit/984485baa6ec3ada85fd6d6791fe2bd777cc6270): exact mirrored selector source (blob 276f20c184f0a0dad8998808ba3cbd5d1ae92826). Existing interactive preview host unchanged; edit mode still disables pin. Same no-data state; no fake market entries or market publishing controls. Paired CI compares selector byte-for-byte. |
| Business Space/vendor | Rechecked BusinessSpaceScreen and BusinessSpaceShared business country/city/address/service coverage. These remain source-domain data, not the shopping country. No vendor runtime change needed for the presentation package. Future eligible-market/coverage contract is coordinated in 1.7/1.9 after backend policy. |
| Shared backend | Reopened prior market architecture and entry evidence; no backend contract changed or required for rendering. No new database access, migration, write, release, credentials, network, GPS or storage permission. Existing country reference list is NOT a commercial market list and is not imported. No account region, delivery address, currency, business location or service coverage changes. |

## Interface contract

`MarketCountryOption`: opaque marketId, countryCode and displayName, all supplied by future authorized adapter, not hard-coded. `MarketCountryData`: discriminated unavailable/loading/error/ready states; ready contains a readonly array. Props: visible, onClose, optional data, selectedMarketId, onCountryPress intent handler. No local selection state, no default, no selection persistence, confirmation or authorization. Render supplied options in supplied order; caller owns selection indicator. Row disabled without handler; optional callback emits only the supplied market ID. This is a display contract, not final backend authority, schema, ISO validation or eligibility rule. Phase 1.3 must validate, normalize and supply approved options before passing them to this component; 1.4 owns draft selection and confirmation.

| Input | Display |
| --- | --- |
| No data / unavailable | Country selection is not available yet. |
| Loading | Loading countries… |
| Error | Couldn't load countries. |
| Ready, empty | No shopping countries available. |
| Ready, nonempty | Scrollable country names and accessible radio indicators; only provided records. |

Close and native back invoke existing onClose; no write or action on open, close, display or radio indicator. The current consumer and preview pass only visible/onClose, so the real application still displays unavailable until Phase 1.3. Synthetic option names appear only in tests, never runtime. Existing English copy retained for the initial interface; new state strings are English, no locale/CMS expansion in this package. No search, flags, new modal layout or additional product rules introduced. Existing modal design retained; row spacing/scroll bounds/radio implementation are technical presentation choices, not a new business policy.

## Tests and observed evidence

- Read-back confirmed paired selector exact blob equality and both existing Home/preview host files unchanged. Regression snapshots updated only for selector module. Previous navigation, gesture and no-side-effect assertions retained.
- Added tests/home-market-selector.test.cjs in each repo. Five tests execute the transpiled real component using lightweight React element/native stubs: default unavailable with no rows and stable entry alias; distinct loading/error/empty states; supplied rows only, ordering, no default and disabled without handler; controlled indicator and exact emitted market ID; close/native-back callback with no storage/network dependency. These are component contract tests, not native render screenshots.
- [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47392047235) as observed at checkpoint: homepage/host plus new selector tests SUCCESS; Konsoliss tests SUCCESS; TypeScript SUCCESS; web export Running at checkpoint. [Broader Expo validation](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47392047244) separately triggered, not certified here.
- [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47392066144): entry parity and selector tests SUCCESS; TypeScript SUCCESS; Goodies tests SUCCESS; Android export SUCCESS; iOS export Running at checkpoint; Konsoliss isolated integration pending. Check linked runs for eventual outcomes of any running jobs.
- No physical-device native visual/scroll/Back/VoiceOver/TalkBack verification; no real supported-market list or end-to-end selection test possible yet. Prior Expo Doctor patch mismatch/Services browser harness issue not in scope. No dependencies or deployments. CI exports are build artifacts only.

## Stop boundary

Phase 1.2 interface implemented. Supported country policy, initial/default country and actual backend list must be approved before implementing Phase 1.3. Do not infer markets from existing account settings, shipping routes or device location. Do not proceed to 1.3, confirmation or persistence without founder direction.
