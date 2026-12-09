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
