# Stayz merchant booking presentation

[Consumer 0071](../patches/0071-consumer-stayz-booking-copy.patch) and [Admin 0072](../patches/0072-admin-stayz-booking-copy.patch) add 16 presentation fields to Vendor Account Studio under `dictionary.account.vendor.stayzmerchantbookings`. They cover headings, loading and unavailable states, time-zone guidance, empty pages, detail controls, pagination and captions for property, guest count and total. The existing shared Retry control remains part of the Business Space layout. The screen uses the existing account language and published-copy reader. Consumers with no published override keep the built-in copy.

The exact Consumer base was `1d4d39e63273ea704abfacda16e3c76f47247e6a` with prerequisite [0067](../patches/0067-consumer-stayz-merchant-booking-reads.patch) applied in isolation. The Admin base was `c433275e6a01110422e875b00dd6d649ded5e53c`. Apply 0071 after 0067 and pair it with 0072. 0066 is independent. Agent 2 retains application integration, the resulting SHA and the post-integration rerun. No migration is required.

| Scope | Verified result |
| --- | --- |
| Business Space Stayz Orders | Mounted candidate used Agent 4’s dispatcher `WTX-BUSINESS-DISPATCH-V-15dd30724001` and existing 52-row booking fixture. All three runs confirmed exact booking `00000000-0000-4000-8000-000000000952`, Garden Studio `10500000-0000-4000-8000-000000000001`, the raw cursor, loading states, page and detail retry, foreign detail rejection and workspace switching. French and Simplified Chinese rendered the published copy and kept the exact USD 99.50. The built-in English case used no CMS override. |
| Vendor Account Studio | The mounted Admin component read all 16 published values in French and Simplified Chinese. The Simplified Chinese editor read `zh-CN` storage and requested the existing `zh-Hans` reference. The editor grant exposes edit controls and gives no publication control. |
| CMS and permissions | Disposable PGlite used the tracked save, publish and public read routines. An ordinary member could not save. A staff editor could draft and could not publish. The publisher exposed the exact values for English, Haitian Creole, French, Spanish and Simplified Chinese. A French publication rollback restored the previous live copy. |
| Backend and records | Buyer, merchant and staff continue to read the booking through their existing authorities and member checks. Booking IDs, date/time, raw cursor, room title, status, currency and amount never enter the CMS payload. The browser replay performed zero writes. [Prior same-record authorization evidence](../dec24/STAYZ-MERCHANT-BOOKINGS.md) |

[Business Space French](../evidence/dec25-stayz-copy/mounted-fr.json) · [Business Space Simplified Chinese](../evidence/dec25-stayz-copy/mounted-zh-CN.json) · [Business Space English fallback](../evidence/dec25-stayz-copy/mounted-en.json) · [Admin editor](../evidence/dec25-stayz-copy/mounted-admin.json) · [CMS lifecycle](../evidence/dec25-stayz-copy/cms.tap) · [Home parity on the Admin candidate](../evidence/dec25-stayz-copy/home-parity.tap)

## Reproduce

Use isolated checkouts and the existing Node 24, PGlite, Playwright and Chromium tooling. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_PGLITE_MODULE`, `CHROMIUM` and `WANTISS_STAYZ_BOOKING_COPY_READBACK`. Set the last variable to a local output file for the publication fixture.

```bash
WANTISS_CMS_STAYZ_BOOKINGS=1 node --test --test-isolation=none handover/agent-5/dec17/cms-publication.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$HOME_CONSUMER_ROOT" "$BUSINESS_EXPORT" stayz-merchant-bookings
WANTISS_STAYZ_BOOKING_STORAGE_LOCALE=fr node handover/agent-5/dec24/stayz-bookings-mounted.cjs "$BUSINESS_EXPORT" handover/agent-5/evidence/stayz-merchant-bookings/isolated-bookings.json "$RESULTS/business"
node handover/agent-5/dec24/export-component-fixture.cjs "$TISS_ADMIN_ROOT" "$ADMIN_EXPORT" stayz-bookings-editor
node handover/agent-5/dec25/stayz-bookings-editor-mounted.cjs "$ADMIN_EXPORT" "$WANTISS_STAYZ_BOOKING_COPY_READBACK" "$RESULTS/admin"
```

Set the Business Space storage locale to `zh-CN` for Simplified Chinese. Omit it and the readback file for built-in English. Mounted transports serve synthetic records on loopback. No hosted publication or database change was made.
