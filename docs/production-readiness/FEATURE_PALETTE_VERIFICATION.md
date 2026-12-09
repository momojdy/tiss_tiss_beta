# Addendum 01 verification

The candidate passed isolated database and React Native Web verification. The PNG bundle accompanies the implementation handoff.

| Evidence | Result |
| --- | --- |
| Palette contract | All 22 origins and both appearances round-trip every field without cross-feature changes. Unknown fields, malformed HEX, invalid opacity and invalid cached versions are rejected. Mixed colors resolve by origin identity even when the HEX values match. Numeric badge foregrounds meet 4.5:1 against the audited defaults and sampled overrides. |
| Chromium component checks | 18 popup cases compare the original and published surfaces and exercise dismissal. 44 feature-and-appearance cases exercise the shared unread indicator. Main read/unread lists and individual conversation popup, Business Space message and notification pages, reduced motion, home dock blinking, multi-origin rules and the Admin editor passed in light and dark. |
| Cache and retry | Chromium retained the last valid publication during a simulated outage, recovered after reconnection, rejected malformed incoming configuration and restored the valid disk cache after reload. |
| Admin workflow | Chromium checked invalid HEX and opacity, a private draft, publication, restore defaults and restore history. The editor shows contrast measurements for the preview surface. |
| Database | PGlite applied the prior CMS lifecycle and permission functions and the byte-identical new migration. Tests cover anonymous/public reads, cross-author draft privacy, rejected unauthorized, expired and pending staff sessions, invalid values, failed stale publication, standalone archival rejection, reset, historical rollback and CMS audit log. |
| Bundles and regressions | Expo consumer web export and Tiss Admin Android bundle export passed. Consumer lint and TypeScript, Admin TypeScript, the palette contract suite, feature homepage regressions, Services, Konsoliss, and the targeted Auth and Goodies Admin suites were run locally. |

Reproduce the contract checks from consumer main with `node tests/feature-palettes.test.cjs`. From Tiss Admin, run `node tests/backend/feature-palettes.cjs` with the paired consumer checkout beside it or set `WANTISS_CONSUMER_ROOT`. The Chromium fixture source and JSON results are included in the evidence bundle. The fixture uses the actual app components with isolated data and blocks non-local traffic. The app-logo fallback can appear in these captures because the fixture does not load remote images.

The Admin editor reuses the actual Goodies, Konsoliss and Arts & Lits popup renderers. Its other feature previews reuse the shared popup with the chosen colors. The separate Chromium captures show the actual consumer layouts for those features.

Installed-device timing, layout and live authenticated Supabase acceptance remain release gates. Source synchronization and local export do not apply the Supabase migration or activate a consumer release.
