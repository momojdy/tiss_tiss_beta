# Stayz revisioned merchant resubmission

Consumer `a4206cb9d43e15d03bd8f23c8f4b66d673051239` and Admin `e4959c62a76e1fd6b3f8071be0deb80500db98c7` with the [combined isolated candidates](INTEGRATION.md) used to produce the paired browser exports. The independent list filter 0054 was verified separately.

`A5-STAYZ-MOUNT-03` extends the existing nine-property suite. It follows synthetic property `10500000-0000-4000-8000-000000000001` through four confirmed writes and keeps the same UUID in Buyer discovery, the Business Space editor and Admin Properties. A staff withdrawal removed the property from the Buyer list. Closing and advancing the unchanged listing preserved its paused state and version. Changing the title saved one revision. The merchant reopened it and submitted that exact revision without another draft write. The submitted property was unavailable to the Buyer and its edit action was hidden. An authorized reviewer opened the revised property and approved it. The Buyer’s refreshed list returned to three properties and opened the revised detail.

The tracked workspace, review and discovery adapters ran in disposable PostgreSQL with the existing synthetic dependencies. Chromium used synthetic Auth and projected isolated Buyer discovery into the view shape the mounted screen expects. The form fixture supplied synthetic photo paths and carried the existing nightly price. No assets, availability, booking, payments or cancellation changed on a hosted service.

Set the runtime paths from the [mounted Stayz replay](../dec21/STAYZ-MOUNTED-CROSS-ROLE.md). Apply the recorded candidate series to the pinned checkouts and build the offline exports. Run from this repository.

```bash
WANTISS_STAYZ_VERIFY_DRAFT_EDIT=1 WANTISS_STAYZ_VERIFY_RESUBMISSION=1 \
  node --test --test-isolation=none --test-reporter=tap handover/agent-5/dec21/stayz-cross-role-mounted.test.cjs
```

[Executed test](../evidence/stayz-resubmission/mounted.tap) · [Exact record and four writes](../evidence/stayz-resubmission/mounted.json) · [Admin after republication](../evidence/stayz-resubmission/admin-republished.png) · [Buyer readback](../evidence/stayz-resubmission/buyer-republished.png)

Agent 2 should record source integration and repeat the scenario at that revision. Agent 1’s separate lock-wait and booking deadlines require their existing dependency checks. This replay leaves the rejection decision, archive mutation, booking access, calendar and native acceptance open. The present mock core treats an unpublished false publication decision as paused, which does not establish actual rejected behavior.
