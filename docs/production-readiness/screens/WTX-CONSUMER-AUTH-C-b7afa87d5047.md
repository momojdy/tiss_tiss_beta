# WTX-CONSUMER-AUTH-C-b7afa87d5047 · Consumer authentication mount

WP-02 source trace in progress. The opening pair is Consumer `9a5659f` and Admin `c03ed8a`. The machine [surface](../MASTER_SCREEN_INVENTORY.json) and [control](../INTERACTION_INVENTORY.json) registers contain source locations and candidate IDs.

| Context | Source trace | Evidence status |
| --- | --- | --- |
| Signed-out landing | [Consumer host](../../../App.tsx#L594) mounts `AuthScreen` by default and has explicit forgot and reset branches. [AuthScreen](../../../src/screens/Main/mainAuthScreen.tsx#L398) also renders a local forgot surface, reachable through the existing card callback. Reconcile it as a shared renderer with distinct entry context before counting. | Source identified. Installed route and hardware back check open. |
| Buyer authentication | [Auth card](../../../src/screens/Main/mainAuthScreen.tsx#L133) switches sign-in and registration. [Host mode resolution](../../../App.tsx#L181) checks the authenticated user, session generation and account grant before entering the buyer Home. | Consumer sign-in and an authenticated Buyer entry passed in Chromium against real local Auth. |
| Business Space authentication | Business registration has two card steps in source. Requested business account mode is checked before the vendor mount. Business registration workflow and feature permission remain separate. | Both registration steps and denial for a Buyer-only account passed. Positive Business Space entry remains open. |
| Goodies courier | The host checks the approved courier roster for the signed-in user before requesting buyer/business account modes. The courier mount is a distinct account-role destination. | Approved courier entry, delivery shell and sign-out passed in Chromium against local Auth. Unapproved, unknown and failed roster reads and native behavior remain open. |
| Tiss Admin authentication | [AuthFlow](https://github.com/momojdy/tiss-admin/blob/c03ed8ac5353a8708dad8be4c27b097e061b7b8f/src/features/admin/auth/AuthFlow.tsx#L199) renders seven source views with invitation and reset paths. [AdminApp restoration](https://github.com/momojdy/tiss-admin/blob/c03ed8ac5353a8708dad8be4c27b097e061b7b8f/src/features/admin/AdminApp.tsx#L78) verifies staff state and grants. | Admin transport and restoration regressions passed. Isolated invitation round-trip and installed role checks remain open. |

The paired `npm run test:auth` commands passed 53 checks in total. They cover request limits, recovery, account gates and selected actual button handlers in controlled fixtures.

### Browser reconciliation

`node scripts/check-auth-census-browser.cjs <web-export> <evidence-dir>` walks the actual Consumer entry point at 390 × 852 in Chromium. It passed ten captured states. The fixture serves the export on loopback, intercepts two synthetic Auth POSTs and blocks all remaining external traffic.

| Candidate state | Verified behavior |
| --- | --- |
| `WTX-CONSUMER-AUTH-C-b7afa87d5047-S0001` | Buyer sign-in mounts, empty submission shows both field errors without a request, and a rejected password reports the mock Auth error. |
| `WTX-CONSUMER-AUTH-C-b7afa87d5047-S0002` | Buyer registration opens and renders the credential form. Submission and email confirmation remain open. |
| `WTX-CONSUMER-AUTH-C-b7afa87d5047-S0003` | B&P 2P registration opens at business identity, requires a full name, then moves the credentials into view. Submission and business approval remain open. |
| `WTX-CONSUMER-AUTH-C-b7afa87d5047-S0004` | Returning from B&P 2P registration shows Business Space sign-in. Signed-in dispatch remains open. |
| `WTX-CONSUMER-AUTH-C-b7afa87d5047-S0005` | Forgot password route, empty-input validation, synthetic acknowledgement and return to sign-in. Actual recovery link activation and password replacement remain open. |

The rendered Next button previously included its arrow glyph in its accessible name. It now exposes the visible label. The role toggles and form-switch button expose their button semantics. The browser test independently verifies the step transition.

The local GoTrue and PostgREST browser suite separately verified Buyer login, denial of Business Space entry to the Buyer-only account, and approved courier entry and sign-out. Signed-in Business Space and Tiss Admin rendering, recovery link activation, OAuth provider completion, real email delivery, and installed-device checks remain open.
