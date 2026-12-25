# December 25 General and Stayz delivery

The application bases are Consumer `a078b3badf4528a5d8572101407072bdce4ff96c` and Admin `46a2e790cc6226cb95f8fe4f7de7aa6f6fed91c9`. Consult [integration coordination](INTEGRATION.md) for the outstanding main commits. All writes below ran in isolated fixtures.

## Merchant Group Buy private drafts

[Consumer 0068](../patches/0068-consumer-general-group-draft-readback.patch) requires the existing draft receipt and reloads the same product and SKU. The receipt revision, exact price, buyer threshold, duration, cutoff and planned units must match. Retry refreshes the authoritative record after an uncertain write. Changing account, workspace or product discards the editor instance. The change adds no publication, checkout, Wallet or stock mutation. The reversible source manifest changes only the merchant draft entry. Reversing it still restores the exact historical source bytes. The two existing Buyer manifest entries are unchanged. 0068 applies independently and after the original 16 patches. Agent 2 owns review of the manifest delta and source integration.

[Admin 0069](../patches/0069-admin-general-group-draft-copy.patch) adds the matching Vendor Account Studio row. The CMS lifecycle checked all 11 labels in English, Haitian Creole, French, Spanish and Simplified Chinese with separate editor and publisher grants. Draft copy stayed private and a rolled-back French publication preserved the previous live payload. The Admin editor reused its existing selector and controls. [CMS results](../evidence/dec25/cms.tap)

The original mounted merchant component displayed “Private draft saved” when the save response was null. The corrected component rejected that receipt and a later response containing a different SKU. It recovered through a fresh authoritative read, confirmed an exact save, and discarded a late receipt after a workspace switch. Browser transport and all records were synthetic. [Baseline](../evidence/dec25/group-buy-baseline.log) · [Mounted results](../evidence/dec25/group-buy-mounted.json) · [Focused tests](../evidence/dec25/general-focused.tap)

## General publication, media and Group Buy

Set `WANTISS_GENERAL_DEC25_TAOBAO=1` on the later Consumer source to include the tracked Taobao size and color checks. The same-source kit and media replay passed alongside those checks. [Late replay](../evidence/dec25/general-late-taobao.tap)

The [supplemental PostgreSQL case](../dec24/general-commerce-paired.test.cjs) loads the tracked permanent eligibility, market selection, supplier media/kit and Group Buy browse routines alongside the existing isolated fixture. An eligible publisher received a permanent grant. A revoked publisher stayed revoked, the Buyer grant kept its expiry, and the migration left financial switches closed. An unapproved or foreign merchant could neither admit the photo nor publish the listing. The accepted photo required the existing Storage metadata. A second recorded supplier URL mapped to the same ready image, a changed image identity was denied, and the source facts stayed byte-equivalent as JSON data. The staff queue received that exact review, draft, workspace and ready asset. The approved Buyer product detail carried the same publication ID, kit SKU and stock as the merchant readback. The merchant then published a browse-only Group Buy campaign for that SKU. Buyer joined no group and no Wallet or order mutation was enabled. [PostgreSQL results](../evidence/dec25/general-publication.tap)

The earlier exact [synthetic $55.25 order and moderation record set](../evidence/dec24-evening-cross-role/general-records.json) is preserved. The new record is separate and covers listing/media eligibility. It seeds supplier facts and supplies local Storage object metadata. A full supplier fetch, hosted authority and mounted General checkout across all roles remain separate acceptance cases. Publish/end stays limited to approved non-transactional Group Buy campaign operations. The same fixture passed after installing Agent 1’s rebased workspace, draft and permanent publication guards in the disposable database. Add `WANTISS_GENERAL_AGENT1_GUARDS=1` to rerun that combined case. [Guarded results](../evidence/dec25/general-agent1-guards.tap)

## Stayz 0067

The existing patch alone was checked and mounted on the current Consumer base. Chromium read booked Garden Studio `10500000-0000-4000-8000-000000000001` and exact booking `00000000-0000-4000-8000-000000000952`. It read 52 records over two pages, including the verbatim microsecond cursor, dates, room, status and USD 99.50. Misbound details were hidden, retries recovered and the prior workspace response was discarded. The existing cross-role SQL fixture covers authorized Buyer, merchant and staff reads. [Current browser result](../evidence/dec25/stayz-booking-mounted.json) · [Current screen](../evidence/dec25/stayz-merchant-booking.png) · [Canonical contract and prior SQL](../dec24/STAYZ-MERCHANT-BOOKINGS.md)

## Reproduce

Apply 0068 and 0069 in isolated copies. Use Node 24, the existing Playwright and Chromium setup and Agent 1's socket-only PostgreSQL fixture. Set `HOME_CONSUMER_ROOT`, `TISS_ADMIN_ROOT`, `WANTISS_PGLITE_MODULE`, `WANTISS_PG_CLIENT`, `WANTISS_NATIVE_PG_BIN` and `CHROMIUM` to the existing local dependencies.

```bash
WANTISS_GENERAL_DEC25=1 node --test --test-isolation=none --test-name-pattern='refreshed General' handover/agent-5/dec24/general-commerce-paired.test.cjs
WANTISS_CMS_GENERAL_GROUP_DRAFT=1 node --test --test-isolation=none --test-name-pattern='tracked CMS|General Group Buy copy' handover/agent-5/dec17/cms-publication.test.cjs
node handover/agent-5/dec24/export-component-fixture.cjs "$HOME_CONSUMER_ROOT" "$GROUP_WEB_EXPORT" general-group-draft
node handover/agent-5/dec25/general-group-draft-mounted.cjs "$GROUP_WEB_EXPORT" "$RESULTS"
```

Use the original revision as the export source and add `--baseline` to the mounted runner to reproduce the old defect. The [existing standalone booking reproduction](../dec24/STAYZ-MERCHANT-BOOKINGS.md#reproduce) uses the existing sanitized fixture.
