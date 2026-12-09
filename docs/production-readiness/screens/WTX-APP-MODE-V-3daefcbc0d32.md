# WTX-APP-MODE-V-3daefcbc0d32 · Business Space mount

The Consumer host chooses Business Space after real Auth identifies the account, courier routing has been evaluated, and `get_my_account_modes` confirms the requested B&P 2P mode. The standalone entry forwards into the registered workspace. `Gate` reads the signed-in user and business membership before rendering an owned workspace. It renders separate loading, profile/session error, membership error, owned workspace, and no-membership setup states. [App dispatch](../../../App.tsx#L181) · [Standalone entry](../../../src/features/BusinessSpace/BusinessSpaceStandaloneEntry.tsx) · [Workspace gate](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L70)

| Navigation family | Registered destinations | Source-backed return behavior |
| --- | --- | --- |
| Main dock | Overview, Features, Orders, Listings, Payouts | Overview clears open work. The other entries open a panel, with Listings sending a Goodies workspace to `goodiesProducts`. |
| Discovery and operations | `feature`, `explore`, `charts`, `actions`, `activity`, `search`, `promotions`, `registration`, `audit` | Registered pages push onto the workspace stack. Stack pop restores the originating profile sheet when appropriate. |
| Inbox | `messages`, `conversation`, `notifications` | The conversation is a nested destination. Notification routing checks the recipient workspace and can switch only to a business in the current membership list. |
| Business account | `help`, `security`, `businessInfo` | Profile-originated pages return to that sheet. Account actions also provide exit to Buyer and sign-out. |
| Goodies operations | `goodiesTools`, `goodiesStore`, `goodiesProducts`, `goodiesBuilder`, `goodiesRequests`, `goodiesOrders`, `goodiesReviews` | The same registered stack with feature access and backend checks. Product and order notification targets preserve the selected entity and owned business. |

The source census records 22 stack keys and five dock controls. A dock control and a nested page may lead to the same renderer. In particular, Goodies Listings and the Goodies product shortcut must be reconciled before counting distinct pages. [Stack dispatch](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L187) · [Dock](../../../src/screens/businessSpace/BusinessSpaceScreen.tsx#L273)

The existing control tests execute the actual dispatcher for every registered key and reject missing and inherited keys. The Goodies API harness checks server-side customer, merchant, staff, and courier scope using real local Auth and PostgreSQL.

The exported workspace triggered `create_business` before the authenticated membership response at `23c98c9c`. The gate now requires a membership result before starting first-workspace setup. Chromium verified five cases at 390×852 using synthetic Auth and PostgREST responses. Membership failure led to the existing retry view without creation, retry reached the owned workspace, Features opened and closed back to the workspace, and a confirmed-empty response triggered one creation request and membership read-back. [Runtime reconciliation](../RUNTIME_RECONCILIATION.json)

These checks verify rendering and client requests. Real local Auth and database verification of the creation and retry paths, native back and gestures, notification-origin transitions and the remaining vendor screens are open.
