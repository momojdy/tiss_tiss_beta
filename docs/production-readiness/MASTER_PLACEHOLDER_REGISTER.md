# Master placeholder removal register

## Addendum 01

| ID | Fixture | Scope and cleanup |
| --- | --- | --- |
| PALETTE-TEST-01 | `tests/feature-palettes.test.cjs` generated HEX and mode cases | Runs under Node only. Constructs documents in memory. |
| PALETTE-TEST-02 | Tiss Admin `tests/backend/feature-palettes.cjs` synthetic users, staff grants, several palette versions | PGlite in-process only. Closes the database after verification. |
| PALETTE-TEST-03 | Chromium verification fixture and PNGs | Loopback-only temporary bundle under `/tmp/wantiss-visual`, with isolated sample notification rows and test palette `#363570`. Excluded from both app bundles and Supabase; PNGs are retained as evidence. |
| PALETTE-PREVIEW-01 | Admin editor preview count of 1 | View-only props passed directly to shared renderers. Never creates a message, notification, CMS draft, or operational record. |
