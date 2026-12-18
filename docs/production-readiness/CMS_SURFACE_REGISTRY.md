# CMS coverage matrix

Wishlist now reads back the exact saved delivery preference before applying it. Mounted Chromium verified the selected radio state, recovery after a failed write, one confirmed owned write, foreign exclusion and Back to Creator Center. The paired Account Studio fields landed in Admin `62c2a2d`. Nine isolated browser and Auth scenarios, 28 focused and CMS checks, six native PostgreSQL checks and both type checks passed. [Evidence](../../handover/agent-2/evidence/dec18-wishlist-address.json)

Agent 5 patches 0030 and 0031 bring 12 managed copy fields to Creator Drafts and Account Studio. The current owner is bound to the draft read, and the Drafts link stays available when Creator Center opens before its availability check finishes. Mounted Chromium verified an unrelated Buyer’s confirmed empty list, cancel with zero writes, one confirmed deletion and return to Creator Center. Ten isolated scenarios, 16 component and CMS checks and six native PostgreSQL checks passed. Admin registry integrated at `5fbca5f`. [Creator Drafts evidence](../../handover/agent-2/evidence/dec17-creator-drafts.json)

Wallet Activity and History share eleven new filter, status and empty-state presentation fields across both Account Studio registries. The isolated lifecycle check verified private drafts and exact publication readback for `en`, `ht`, `fr`, `es` and `zh-CN`. Filter and transaction IDs stay with the Wallet contract. [Paired implementation](../../handover/agent-5/dec17/WALLET-ACTIVITY-COPY.md) · [Mounted readback](../../handover/agent-2/evidence/dec17-wallet-history-notification.json)

Agent 5’s December 17 four-pillar delta traces Wallet and Utility copy, staff authority, merchant operations and Creator surfaces to their source owners. The Business Space Promotions guard uses the existing copy while scoping the legacy view to the active account and workspace. Generic promotion authority remains open. [CMS catalogue](../../handover/agent-5/dec17/CMS-CATALOGUE.md) · [Dependency and permission matrix](../../handover/agent-5/dec17/DEPENDENCY-DELTA.md)

The current Wallet, Utility and Skin Archive presentation fields share one registry in Consumer and Tiss Admin. The app language selector keeps `zh-Hans`, and the CMS uses `zh-CN` with existing authored script-tagged copy as a compatibility fallback. Creator title drafts use their separate existing dictionary and current-version check. [Paired test results](../../handover/agent-2/evidence/dec17-account-creator-cms.log) · [Admin integration](https://github.com/momojdy/tiss-admin/commit/15eed68f56b7543d91084759034ccb45aa9e2348)

Business Space Requirements uses the existing operational declaration and document boundary. Current read failures and scope changes hide mutation controls before the operator can act. The canonical registration documents and feature-specific requirements still have separate authority. [Contract evidence](../../handover/agent-5/dec17/FEATURE-REQUIREMENTS.md)

## Addendum 01

| Surface | Authority | Access | Lifecycle |
| --- | --- | --- | --- |
| Feature Palette editor | Content Studio → Feature Color Palette | CMS content view; edit for creating drafts; publish manage and draft ownership for publication | App defaults → private draft → published version → archived publication |
| Consumer and Business Space | `wantiss_cms_content`, key `wantiss.feature-palettes`, locale `en` | Public published rows through existing read access and RLS | Startup/foreground/reconnect fetch, 30 s foreground polling, bounded retry on error, persisted last validated version |
| Operational messaging, notifications and permissions | Existing feature services and authoritative business tables | Existing participant, vendor and role rules | The palette document contains presentation fields only |

### Architecture decision

Use one sparse schema-v1 JSON document and the existing CMS audit log, role gate and version lifecycle. A partial unique index protects the single publication. A trigger enforces the feature, mode, field, HEX and opacity schema and checks the draft's base against actual publication history. A deferred trigger requires a successor when a published version is archived. Existing CMS advisory locking serializes writers for this key. A failed publication rolls back changes to the previous version in the same transaction.

A private draft belongs to its creator. A restore pulls the selected feature's two modes into the editor against the current published version and must be saved and published as a new version. A newly published empty override restores the corresponding built-in styles while preserving history.

Both repos carry the same migration so their source contracts can be tested together. Apply its version once to the shared migration ledger, through the separately authorized release process.
