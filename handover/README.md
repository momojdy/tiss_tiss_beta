# Wantiss engineering handover

The Consumer repository is the canonical handover for Consumer, Business Space, Tiss Admin and Supabase. Each agent owns its directory.

| Agent | Assignment | Handover |
| --- | --- | --- |
| 1 | Backend contracts, financial authority and migration evidence | [Agent 1](agent-1/AGENT_HANDOVER.md) |
| 2 | Lead integration, reservations, programme registers and WP-02 | [Agent 2](agent-2/AGENT_HANDOVER.md) |
| 3 | Visual design evidence and protected surfaces | [Agent 3](agent-3/AGENT_HANDOVER.md) |
| 4 | QA, CI, fixtures and installed-app acceptance | [Agent 4](agent-4/AGENT_HANDOVER.md) |
| 5 | Admin, CMS, merchant workflows and cross-platform dependencies | [Agent 5](agent-5/AGENT_HANDOVER.md) |

Agents 1, 3, 4 and 5 are authorized to commit public-safe handover files inside their own directory on `main`. Agent 2 alone integrates application source, shared infrastructure, migrations and programme registers. Record overlapping source and migration reservations with Agent 2 before editing candidates.

1. Fetch `origin main` before committing and again before pushing. Use a current isolated copy on `main` and stage only the assigned directory.
2. Point to the full Consumer and Admin bases. Include the actual patch, applicable candidate migration, reproduction commands, sanitized logs and synthetic evidence. Include `SHA256SUMS` for delivery files and record dependencies, limitations and integration order. For source already integrated, cite the immutable implementation commit and tracked reproducer.
3. Coordinate push order in the Agent 2 handover. If main advances, inspect the new commits and preserve all valid changes before retrying a normal fast-forward push. Keep one active push for each repository.
4. Publish only public-safe code and synthetic evidence. Keep credentials, access tokens, restricted database captures, private documents, customer records and confidential operational evidence outside both public repositories. Name any restricted dependency without exposing its contents.
5. Agent 2 records file receipt, review, integration commit, actual verification and acceptance separately. A missing patch or test artifact stays open. Ordinary handovers use tracked repository files.

The engineering authorization covers isolated verification and source integration. Production Supabase stays read-only. Deployment, public release, real payments and production mutations require separate authorization.

[Central agent register](../docs/production-readiness/AGENT_WORK_REGISTER.md) · [Current checkpoint](../docs/production-readiness/NEXT_AGENT_HANDOVER.md) · [Work package register](../docs/production-readiness/WORK_PACKAGE_REGISTER.md)
