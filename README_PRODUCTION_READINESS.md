# Wantiss production readiness

The production-readiness program covers the consumer app, Business Space, Tiss Admin, and their shared Supabase backend. Source, isolated evidence, and release authorization are tracked per work item.

## Addendum 01 · Feature Color Palette

The palette contract uses the existing CMS publication lifecycle for 22 existing consumer and Business Space origins. Tiss Admin Content Studio exposes the Feature Color Palette editor. An authorized editor can save a private draft and a staff member with publishing rights can publish their saved draft. Restoration creates a new publication. Consumer and Business Space use the last validated version on a failed refresh.

The consumer implementation starts from main commit `2cc8f24bc5aa680a0a951d1b2950ab97eb5209a7`. The matching Admin work starts from `ad372647456a3b9edd2eb9fa567b9e51c8fc8b8e`. The paired migration is `20261209060000_wantiss_feature_palettes.sql`.

| Register | Scope |
| --- | --- |
| [Design system](docs/production-readiness/DESIGN_SYSTEM_LOCK.md) | Existing tokens, overrides, mixed-origin and motion rules |
| [Shared components](docs/production-readiness/SHARED_COMPONENT_INVENTORY.md) | Source, render surfaces, and feature applicability |
| [CMS coverage](docs/production-readiness/CMS_SURFACE_REGISTRY.md) | Permissions, lifecycle, versioning, and consumer reads |
| [Placeholder removal](docs/production-readiness/MASTER_PLACEHOLDER_REGISTER.md) | Isolated data, test harnesses, and removal |
| [Addendum verification](docs/production-readiness/FEATURE_PALETTE_VERIFICATION.md) | Tests, evidence, and acceptance gates |

Production acceptance requires the authorized shared migration and installed-device verification of the consumer, Business Space, and Admin workflows.

## Programme checkpoint · 2026-12-09

[Master work package register](docs/production-readiness/WORK_PACKAGE_REGISTER.md)

- **WP-00 preflight recorded.** Both current main baselines, read-only Supabase ledger, local capabilities, and six exact-revision CI failures are recorded in the [dependency register](docs/production-readiness/DEPENDENCIES_AND_BLOCKERS.md).
- **WP-01 requirements trace started.** The initial [rules register](docs/production-readiness/BUSINESS_RULES_REGISTER.md) and [decision log](docs/production-readiness/BUSINESS_DECISIONS_LOG.md) preserve approved boundaries and list the source evidence still needed.
- **WP-02 census underway.** The [screen inventory](docs/production-readiness/MASTER_SCREEN_INVENTORY.md), [interaction inventory](docs/production-readiness/INTERACTION_INVENTORY.md), and [initial deferred surfaces](docs/production-readiness/MISSING_AND_DEFERRED_SURFACES.md) track the static scan and source gaps. The [runtime register](docs/production-readiness/RUNTIME_RECONCILIATION.json) links rendered Consumer Auth and cart search cases to their source IDs. The [Tiss Admin host trace](https://github.com/momojdy/tiss-admin/blob/74bd81e/docs/screen-host-census.md) covers 16 source destinations.

The Business Space gate now waits for a verified membership response before starting first-workspace setup. It preserves the existing retry and setup interfaces. Five Chromium cases verified membership failure, retry, the Features panel and return, and the confirmed-empty setup path with isolated responses. The seven Admin Auth views also have a paired source trace. [Business Space evidence](docs/production-readiness/WP02_BUSINESS_SPACE_VERIFICATION.json)

Six isolated Supabase Auth and PostgreSQL checks verified owned, foreign and empty Business Space memberships. Four integrated Chromium cases verified owner recovery on Retry, fresh B&P 2P signup denial and both Listings paths. The Goodies dock and Tools Products returned to their respective entry points after showing the same product. The Admin Chromium run verified Overview and Analytics navigation for Super Admin, Analytics-only routing and reload for restricted staff, and sign-out for suspended staff. Installed-device checks and the wider route and role census remain open. First-workspace creation awaits [WTX-DEC-0007](docs/production-readiness/BUSINESS_DECISIONS_LOG.md). [Admin staff evidence](docs/production-readiness/WP02_ADMIN_STAFF_VERIFICATION.json) · [Next agent handover](docs/production-readiness/NEXT_AGENT_HANDOVER.md)
