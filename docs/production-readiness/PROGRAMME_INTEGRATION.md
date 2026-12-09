# Wantiss programme integration

## Current package

WP-02 remains the active package. WP-00 preflight is recorded. WP-01 has a source-backed decision register, with remaining original references and feature-level requirements tracked in their owning packages. The source census and verified runtime cases are the current integration baseline. [Work package register](WORK_PACKAGE_REGISTER.md) · [Runtime cases](RUNTIME_RECONCILIATION.json)

## Work carried forward

| Workstream | Source and integration disposition |
| --- | --- |
| Business Space access and first workspace | Consumer `96dbd218` and Admin `b580f1d` implement the founder-approved application flow. The integrated run now exercises the applicant, reviewer and approved workspace through both actual apps. [Baseline](WP02_BUSINESS_SPACE_ONBOARDING_VERIFICATION.json) · [Paired approval evidence](WP02_PAIRED_APPROVAL_VERIFICATION.json) |
| Admin authentication and staff shell | Admin `96e3327` and `4b98b08` record fixture and isolated Auth results retained in the verified baseline. [Staff routing evidence](WP02_ADMIN_STAFF_VERIFICATION.json) |
| Admin directory, operations and finance | Consumer `ccba9c6f`, `22919bef` and `01071618` pair with Admin `4ee2982`, `360d587` and `8d273c4`. The recorded browser walks are the starting point for the next cross-role check. [Ecosystem](WP02_ADMIN_ECOSYSTEM_VERIFICATION.json) · [Operations](WP02_ADMIN_OPERATIONS_VERIFICATION.json) · [Finance](WP02_ADMIN_FINANCE_NAVIGATION_VERIFICATION.json) |
| Admin Content Studio | Admin `89919d0` uses the existing CMS grant and retains page selection independently of the version being opened. Consumer and Business Space continue to read the existing publication contract. The paired runner verifies private reads and return navigation. [Content Studio](WP02_ADMIN_CONTENT_VERIFICATION.json) |
| Admin People | Admin `c48a043` opens staff records by account ID. The shared account restriction read supplies the current and lifted rows. Admin `128962a` opens the linked workspace or exact Operations record from People. [People](WP02_ADMIN_PEOPLE_VERIFICATION.json) · [Business routes](WP02_ADMIN_PEOPLE_BUSINESS_VERIFICATION.json) |
| Admin audit and access requests | Admin `9d246c9` uses the supervised access fallback for signed-in staff. The audit route reads its persisted event through the existing RPC. Durable requests and their review workflow remain part of staff authorization. [Audit and access](WP02_ADMIN_AUDIT_ACCESS_VERIFICATION.json) |
| Admin Branding | Admin `8101376` waits for saved branding before edits. Isolated PostgreSQL read-back confirmed the synthetic name, retained image paths and matched the audit actor. Staff settings grants stay separate from brand publication authority. [Branding](WP02_ADMIN_BRANDING_VERIFICATION.json) |
| Admin dedicated editors | Admin `8e1476d` preserves the Goodies and Konsoliss selections when their workspace editors return to Content Studio. The isolated Goodies denial covers the existing service and Content grant boundary. [Dedicated editors](WP02_ADMIN_DEDICATED_EDITORS_VERIFICATION.json) |
| Marketplace search | The Consumer preview cart sheet retains its scrolling body, so catalogue picture selection reaches matching results. Chromium distinguished the general and cart routes and verified their respective returns. [Marketplace verification](WP02_MARKETPLACE_SEARCH_VERIFICATION.json) |
| Stayz buyer routes | The Stayz tab host and its five destinations have a source trace and a Chromium walk. Invalid price input stays in Filters. Correcting it returns to the previous results. [Stayz verification](WP02_STAYZ_ROUTES_VERIFICATION.json) |
| Buyer Home feature entries | The full Buyer export opened Stayz from the actual Home carousel and returned to Home. Services, Habita, Rideza and Bidz also passed the existing source Home and return checks. The session witness and synthetic checkout survived PostgreSQL restore. [Buyer Home evidence](WP02_BUYER_HOME_VERIFICATION.json) |
| Static source dispositions | All 49 exceptions from the literal-import trace have source dispositions. The active Metro web alias contributes a platform state to its parent surfaces. Unique destination and state counts still require route and runtime reconciliation. [Source dispositions](WP02_STATIC_ENTRY_RECONCILIATION.md) |
| Android Admin smoke | Local ADB and Maestro verified recovery entry and return in the Admin development bundle. The emulator uses software emulation. Signed-in onboarding and approval remain open. [Android verification](WP02_ADMIN_ANDROID_SMOKE.json) |
| Stayz Admin | The existing draft PR is based on `main` and headed by `3011d6c6`. Its November check runs passed on that revision. Stayz integration belongs to WP-20 and requires paired evidence on the current contract. The draft is outside this checkpoint. [Admin PR #6](https://github.com/momojdy/tiss-admin/pull/6) |

At intake both local worktrees were clean and fetched `main` matched the Finance checkpoint. The shared workspace contained one canonical handover. Work from separate Codex sessions becomes visible here once it is shared in the repositories, a handover or an accessible PR. The fetched Consumer repository had no open PRs at intake.

## Integration boundaries

Keep current package evidence paired by commit and environment. Accept a cross-role flow only when the same canonical records are read back under the relevant roles. Keep isolated browser and installed-device evidence distinct. The existing release gates, Finance policy dependencies and downstream feature decisions remain recorded in their owning packages. [Business decisions](BUSINESS_DECISIONS_LOG.md) · [Dependencies](DEPENDENCIES_AND_BLOCKERS.md) · [Current handover](NEXT_AGENT_HANDOVER.md)

The approval drawer now routes by the application’s linked business ID. The previous generic list navigation could also reuse a stale selection. The link is available once the application has a linked business and the reviewer can read Ecosystem. This uses the existing approval RPC and site roles with a UI-only change, so the migration and Consumer app source stay at their recorded revisions. The paired test checks the previous failing route and confirms the same private workspace in both apps. [Paired verification](WP02_PAIRED_APPROVAL_VERIFICATION.json)
