# Stayz buyer route trace

The Stayz entry opens a stack with 21 declarations. The `Tabs` declaration is a navigation container for Home, Saved, My stays, Messages and Profile. Count the five child destinations once. Filters is a modal within the stack. The other 19 stack declarations identify potential destinations and still require their applicable state checks. [Root stack](../../../src/screens/Stayz/stayzRootNavigator.tsx) · [Nested tabs](../../../src/screens/Stayz/stayzTabNavigator.tsx)

| Route | Chromium at 390 × 852 with the local Stayz demo API |
| --- | --- |
| Home → Hotels → Results | The hotels category opened the results and showed Marina Suites. |
| Results → Filters → Results | The former modal accepted invalid price text and returned to Results. The updated maximum field reports the invalid entry, stays in Filters, and returns to the same hotel results after correction. Both price inputs have accessible names. |
| Results → Property → Results | Marina Suites detail opened with its photo entry. Back restored the results and the same hotel. |
| Nested tabs and return | Each of the five tab destinations selected independently. Home returned to the fixture host. |

Set a disposable Expo copy's entry to `scripts/fixtures/stayz-route-entry.tsx` and export Web. Run `node scripts/check-stayz-routes-browser.cjs <export-dir> <evidence-dir>` with Playwright. Live availability, checkout, bookings and installed-device details have separate acceptance requirements. [Browser verification](../WP02_STAYZ_ROUTES_VERIFICATION.json)
