# Account Studio and Creator publication verification

Consumer base `ef716145f93e02cc498c0415676c6b8af57e24a2` includes the integrated Promotions correction `15039ebe` and Wallet Activity cursor. Admin base `e545e51207ea32509a807032f5d0fa9b50faa001` includes the integrated financial request queue correction. Agent 2 integrated the CMS and Creator frontend changes at Consumer `fd976fba` and Admin `15eed68f` after 32 scoped checks. [Integration receipt](../../agent-2/evidence/dec17-account-creator-cms.log) · [Hosted Admin validation](https://github.com/momojdy/tiss-admin/actions/runs/50001300306)

- Consumer applies registry patch 0004 followed by locale patch 0007. Admin applies revised registry and locale patch 0005 and the Creator editor patch 0008. Run `git apply --check` on the identified bases. Wallet, Social and merchant data remain owned by their existing contracts.
- The generic draft function from `20261031191833` accepts two-letter region forms, including `zh-CN`. It rejects `zh-Hans` with its existing invalid-locale error. The existing public reader selects the requested stored locale exactly. The prior 0005 writer attempted the script tag. The new Account Studio pair stores `zh-CN` while keeping the `zh-Hans` app option and reading valid script-tagged copy as a compatibility fallback.
- Creator uses `dictionary.creator_center` and the paired Admin constraint `20261215174600`. The Consumer hook already maps `zh-Hans` to `zh-CN`. The new editor checks the latest draft or live version before saving and rechecks the exact draft before publication. It preserves unrelated dictionary fields. The preflight protects against an observed stale form. Simultaneous writes between the preflight and RPC still rely on server transaction semantics.
- The synthetic SQL fixture uses the tracked invitation-aware permission function, CMS lifecycle functions, exact-locale public reader, and Creator constraint. It verifies ordinary-member and anonymous denial, independent editor and publisher grants, undelivered draft visibility, approved title validation, exact-locale public readback, archive, and revocation. The fixture supplies synthetic table records and does not represent a complete Supabase restore.
- Agent 4's separate Creator suite verifies three synthetic drafts, three private and three public Works, scoped profile/media visibility, reactions, discussion replay, blocking and analytics. Its mounted proof covers visible and restricted Moments after integration. Those are separate from this editorial title fixture. [Agent 4 verification](../../agent-4/VERIFICATION_DEC17.md)
- Agent 2 verified the integrated Wallet Activity cursor in PostgreSQL and 35 local API/browser/restore cases. Agent 4's native cursor and rollback evidence uses the exact adapter. Provider activation, generic merchant and Finance authorities, requests, role templates, export fulfilment and Creator moderation remain distinct gates. [Integration evidence](../../agent-2/evidence/dec17-wallet-activity-paging.json)

Run from the handover root with the exact Consumer and Admin checkouts, their dependencies, and an installed `@electric-sql/pglite@0.3.14`. Set `WANTISS_PGLITE_MODULE` to its module location when it is installed outside this checkout's resolution path.

```sh
export HOME_CONSUMER_ROOT=/path/to/consumer
export TISS_ADMIN_ROOT=/path/to/tiss-admin
node --test --test-isolation=none handover/agent-5/scripts/*.test.cjs \
  handover/agent-5/dec17/{finance-queue,cms-publication,cms-locale-and-creator-editor}.test.cjs
```

The fixture holds all writes inside its disposable PostgreSQL instance. Actual hosted publication, mounted verification of the integrated editor, and installed app acceptance remain separate gates.
