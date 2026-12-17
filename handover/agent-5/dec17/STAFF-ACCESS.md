# Staff access and role template states

Consumer base `fd976fbae08e6157c9fdf2c6e79c87e770e360ca`. Admin base `15eed68f56b7543d91084759034ccb45aa9e2348`. [Patch 0010](../patches/0010-admin-staff-access-and-role-states.patch) is an Admin candidate in the reserved Requests and People scope.

- Signed-in My Access uses `listPermissionGrants(userId)` against the existing `wantiss_admin_permission_grants` table. It displays current, nonrevoked grants for the signed-in staff UUID and distinguishes loading, retryable failure and confirmed empty. The owner RLS already permits this read. The component also filters returned rows by owner and drops a response that resolves after an account change.
- The signed-in account and request drawer direct staff to a Super Admin while the real request queue is unavailable. An open demo form cannot submit after the staff account signs in. The existing preview uses its existing data.
- Signed-in Roles identifies unavailable templates and removes the unsupported creation action. Existing server-backed individual permissions remain available to authorized staff. Stable Admin surfaces are Roles `WTX-ADMIN-PEOPLE-A-f76f838a5275` and access request drawer `WTX-ADMIN-DRAWERS-A-ffc38ac1a69a`.

The disposable PostgreSQL fixture loads the tracked grants table, invitation-aware permission function and owner-select policy. It checks two synthetic staff accounts, an authorized administrator and anonymous access. The ordinary accounts see exactly their own rows, the administrator retains directory scope, and the My Access read still requests that administrator's own UUID. Direct mutation remains denied. The patch introduces no RPC or migration. Durable access requests and role templates require their own approved persistence and review authority.

With the identified checkouts and dependencies installed, apply the patch in the Admin checkout. Use Node 24 and `@electric-sql/pglite@0.3.14`, setting `WANTISS_PGLITE_MODULE` when the package is outside normal resolution.

```sh
export HOME_CONSUMER_ROOT=/path/to/consumer
export TISS_ADMIN_ROOT=/path/to/tiss-admin
node --test --test-isolation=none handover/agent-5/dec17/{staff-access-follow-up,staff-own-grants-policy}.test.cjs
```

Agent 2 owns integration. Mounted and hosted verification of this follow-up remain pending. [Sanitized combined run](../evidence/staff-access-and-role-states.log)
