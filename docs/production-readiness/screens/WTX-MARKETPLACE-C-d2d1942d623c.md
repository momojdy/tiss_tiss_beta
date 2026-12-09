# WTX-MARKETPLACE-C-d2d1942d623c · Cart-origin search

This is the dedicated `search/from-cart` destination. It shares a route discriminator with General search and mounts its own renderer when the `fromCart` flag is set. The cart header calls `openCartSearch`. The controller pushes the search route with an empty query, then pushes results with the cart origin preserved. Browser back controls pop to the dedicated search page and then to the same cart. [Mount](../../../src/screens/Main/home/discovery/HomePreviewJourney.tsx#L60) · [Controller](../../../src/screens/Main/home/discovery/useHomeDesignPreview.ts#L119)

| State | Rendered result at 390 × 852 in isolated Chromium |
| --- | --- |
| Cart selection | A selected cart group can be deselected. Its visual and accessible check state agree. |
| Search entry | The cart opens the dedicated Search screen with an empty input. |
| Picture and voice sheets | Both sheets open and close. Picture mode presents local catalogue images. Voice mode uses the keyboard’s dictation field. Photo recognition, microphone services and OS dictation were outside this test. |
| Results | Enter submits a typed query and opens the catalogue results with that query in the title. |
| Return | Results → Search → Cart keeps the deselected group and checkout count. |

Chromium captured seven states with the actual cart, search and catalogue components in the existing isolated Home preview export. The browser exposed the checkbox role but omitted its checked state. `CartCheck` now supplies the same selected value to the Web ARIA attribute and the native accessibility state, including mixed selection.

The follow-up exercised the general preview Search alongside cart-origin search in the same fixture. It verified blank submission, the no-results state, the caption specific to general search, query restoration and return to the same empty cart. The old fixed-height cart sheet collapsed its scroll body to zero height. The updated body fills bounded sheets and retains the compact layout for automatic-height sheets. Chromium selected a catalogue picture and read its matching results, then returned to the cart. The dictation input and an address selection also remained usable. [Follow-up verification](../WP02_MARKETPLACE_SEARCH_VERIFICATION.json)

Build the fixture by setting the entry of a disposable Expo copy to `scripts/fixtures/marketplace-search-entry.tsx` and exporting Web. Run `node scripts/check-marketplace-search-browser.cjs <export-dir> <evidence-dir>` with Playwright and Chromium. Actual OS dictation, production Home search and native hardware-back acceptance remain open.
