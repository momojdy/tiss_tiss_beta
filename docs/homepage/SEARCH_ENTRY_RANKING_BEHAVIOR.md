# General search ranking behavior

Search discovery keeps verified ordinal ranks from the existing ranking endpoint. When a ranking has fewer entries than the page size, current published listings from the same selected market and department fill available places as Discover cards without rank numbers. The ranking and discovery cursors are independent and duplicate product IDs are suppressed.

Verified shop ranks navigate to their storefront. Discovery cards navigate to product details. Empty catalogue scopes remain empty. The change does not modify publication, payment, inventory, or permission rules.

The search entry shows a three-column compact grid, a single image-search action opening the system photo library directly, and an always-visible account-local history section. Search history can be expanded, replayed, removed, or cleared. Cancelling the system photo picker preserves the current screen; selecting a photo starts the existing visual search, while the listing code scanner remains separate.

Regression coverage lives in the search-entry unit and browser tests. The browser host uses isolated fixture data. Native gallery presentation requires verification on a physical device; mocked-picker tests cover selection, cancellation, duplicate presses, and stale requests.
