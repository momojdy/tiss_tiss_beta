# Home carousel — four-card promotional banner anchoring repair

2026-12-05, Asia/Manila. Founder reported the four-card promotional container below Featured Picks / Flash Deals appears to glitch vertically during horizontal category expansion. Founder explicitly clarified the target is that container, not overlapping category icons, and approved the fixed 244dp stage correction. This is a scoped layout repair, not a new roadmap package or redesign.

## Diagnosis and implementation

Before: category height interpolated 88→244 and teaser height 156→0 as separate normal-flow siblings. Sum equals 244 mathematically, but independent animated native layout updates can momentarily move the following sibling. This is a source-supported plausible cause, not a measured native-device trace of the original bug.

After: shared HomeCarouselStage reserves exactly CAROUSEL_EXPANDED_H=244 logical points in one nonanimated relative View, flexShrink 0, original 6dp top margin and clipping. Carousel slot is absolute top=0; teaser slot absolute bottom=0; both fill horizontal width and use box-none wrapper hit behavior. Their existing animated heights, clip, fade, progress, item trajectories, indicator, 450ms settle, gesture policy and vertical scrolling remain unchanged. At progress 0, category height 88 and teaser 156; at 1, category 244 and teaser 0. The next normal-flow sibling is positioned from the invariant stage, not the two animated child measurements. Preserve original promo margin and styles. Both eligible/live and neutral placeholder paths use this stage; feature and market eligibility unchanged. Promo and feed remain outside the stage. The banner testID is added to the real and neutral roots; it does not modify their design or internal animation.

Consumer [4c9427f](https://github.com/momojdy/tiss_tiss_beta/commit/4c9427f359222ffca62ea2bdf2375fd919f453a5), Admin [36ec38e](https://github.com/momojdy/tiss-admin/commit/36ec38eee46427b919d8510811479bdb38e98882). Same stage and neutral surface source and tests; admin preview uses its own original editable carousel and live teaser JSX inside the stage. Existing CMS edit targets and draft controls preserved. Vendor/Business Space unaffected; no runtime changes needed. No database, permissions, data, dependency or deployment changes.

## Verification

- New actual compiled stage regression checks fixed 244dp geometry, top/bottom anchoring, pointer events and 1001 progress samples. Source wiring verifies both live and neutral teaser paths inside the stage and promotion/feed outside. Existing main source fingerprints updated only for authorized changes. Admin paired source/test parity enforced.
- Existing isolated actual React Native Web browser fixture now uses the same stage with neutral and live-presentation promotional cards (test fixtures only). Browser workflow samples rendered animation frames during horizontal drag AND settle in both directions at 320,390,430px. It checks actual four-card banner viewport Y and stage-relative Y drift ≤1px, stage height drift ≤1px, intermediate frames and exact endpoints, alongside existing vertical scroll/offset restoration/search checks. It records per-case frame counts/drift and screenshots/report artifact. No native installed-app, frame-rate benchmark or authenticated full-screen acceptance claimed.
- [Consumer CI](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47539050824): Home/host regressions SUCCESS; Konsoliss SUCCESS; TypeScript SUCCESS; web export SUCCESS.
- [Admin CI](https://github.com/momojdy/tiss-admin/actions/runs/47539097040): Home parity FAILURE; TypeScript SKIPPED; Goodies SKIPPED; Android SKIPPED; iOS SKIPPED; Konsoliss isolated integration SKIPPED.
- [Browser CI and report artifact](https://github.com/momojdy/tiss_tiss_beta/actions/runs/47539050826): Actual Chromium touch and scrolling checks SUCCESS.
- Any running checks above are not final results; inspect linked runs. Existing unrelated validation findings remain separate. Physical-device confirmation of original reported visual glitch still required.

Stop here; preserve current roadmap progress. Do not change category trajectories, four-card internal animation or feature release scope under this fix.
