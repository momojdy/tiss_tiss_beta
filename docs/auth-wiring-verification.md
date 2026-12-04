# Auth wiring verification — 2026-12-04

The customer and staff apps use the same Wantiss Supabase project (`ycbirmgppwavorwudlrv`). Existing layouts and the customer app's explicit sign-in on launch are preserved.

## Access contract

- Buyer and B&P 2P routing uses `get_my_account_modes`; Business mode remains distinct from business verification and feature approval. Vendor-to-Buyer/Wallet switches check Buyer membership too.
- Courier routing requires an approved `goodies_courier_roster` row. Editable `profiles.role` does not grant courier access.
- Staff requires a server-verified Auth user, confirmed email, an active `wantiss_admin_staff` row, a completed/non-expired invitation, and a successful permission-grant lookup. Invitation completion is `invitation_expires_at IS NULL`, as written by `wantiss_admin_accept_invitation`, not editable user metadata.
- Recovery/invite links must establish a session through PKCE, token-hash verification, or a valid access/refresh token pair. A route name alone is insufficient. Duplicate listeners reuse one redemption; cached links cannot be reused under another identity.
- Sign-out clears staff grants. Access responses from before a sign-out/recovery transition cannot restore a dashboard.

## Request protection

`src/auth/authFetch.ts` bounds Auth requests with a 15-second abort deadline. Device-side limits allow five password login/verification attempts per minute and one registration/reset-email request per minute, prevent overlapping sensitive requests, and honor server 429 `Retry-After` (at least 60 seconds). Refresh and API data requests are not counted against these UI limits.

These in-memory limits are UX protection, not an authoritative abuse barrier: restarting the app resets them. Supabase Auth provides server-side endpoint limits. No production Auth rate-limit, CAPTCHA, SMTP, redirect allowlist, or password-policy setting was changed or its configured numeric value assumed. Check deployed values at https://supabase.com/dashboard/project/ycbirmgppwavorwudlrv/auth/rate-limits before release.

## Validation

- `npm run test:auth`: transport, cooldown, recovery and access-routing regression tests.
- TypeScript checks in both repositories; customer `npm run lint`; targeted admin lint using the customer's installed ESLint config.
- Existing Goodies regression suites in both repositories.
- Read-only live database inspection confirmed account-mode, staff-acceptance and permission RPC contracts. Anonymous mode lookup/registration/staff acceptance are denied. Direct authenticated insertion of account modes and updates to staff/courier approval are denied.
- The customer's existing `App.tsx` has 77 pre-existing `react-hooks/error-boundaries` errors under full-file lint; comparing `HEAD` shows the same count. The configured lint script passes. Targeted admin lint has warnings only.

## Remaining live acceptance

Use controlled test accounts to exercise real email delivery, password recovery, invitation acceptance, denied/suspended staff, and Buyer/B&P 2P/courier sign-in on device. Ensure `wantiss://reset-password`, Expo development URLs where used, and `wantiss-admin://reset-password` are allowed redirects. Test configured CAPTCHA/SMTP/server limit settings without sending bursts to production. Live public Auth settings confirm Google/email enabled, Apple/phone/anonymous disabled, signup allowed, and email auto-confirm enabled. Google now uses the existing Supabase provider with PKCE, an auth browser callback, cancellation handling, and the same server account-mode checks as password login. Apple still gives an unavailable message. A live authorize request returned a redirect to accounts.google.com with the expected Supabase callback; no Google account was signed in. Add the app auth-callback URL to the allowed redirect list for the installed build. No database schema changes or production deployment were made.

## Backend follow-up

The security advisor reports leaked-password protection disabled. The connected Supabase tools do not expose private Auth configuration read/update endpoints, so this setting, numeric server rate limits, SMTP, and redirect allowlists have not been changed or verified through a management API. Public settings and authorization redirects do not establish email deliverability or end-to-end OAuth acceptance. Database checks found no additional required schema change for the access contract above.
