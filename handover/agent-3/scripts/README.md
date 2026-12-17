# Reproduce the mounted browser checks

Use the recorded Consumer source in an isolated checkout and install its pinned dependencies with `npm ci --legacy-peer-deps`. Copy this handover directory into the checkout if you are reproducing an earlier source revision. Apply the numbered candidates with `git apply --check` before `git apply`. Patch 0001 allows the pinned Consumer source to compile. Patch 0002 is independent.

Install Playwright 1.66 with Chromium in a temporary tool directory and point `NODE_PATH` at its node_modules. Alternatively set `CHROMIUM` to an installed Chromium executable. All fixture routes are attached before navigation. The scripts intercept the app's configured backend and abort external traffic. The publishable value below is deliberately synthetic.

```sh
env -u EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW CI=1 EXPO_NO_DOTENV=1 EXPO_OFFLINE=1 SENTRY_DISABLE_AUTO_UPLOAD=true \
  EXPO_PUBLIC_SUPABASE_URL=https://ycbirmgppwavorwudlrv.supabase.co \
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_visual_fixture_only \
  node_modules/.bin/expo export --platform web --output-dir /tmp/wantiss-agent3-export
VISUAL_CASE=guide VISUAL_MODE=light node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-guide-light
VISUAL_CASE=guide VISUAL_MODE=dark node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-guide-dark
EXPECT_CASHIN_ARIA=1 VISUAL_CASE=wallet VISUAL_MODE=light node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-wallet-light
EXPECT_CASHIN_ARIA=1 VISUAL_CASE=wallet VISUAL_MODE=dark node handover/agent-3/scripts/wallet-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-wallet-dark
MEMBER_CASE=sizes node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-member
MEMBER_CASE=moments VISUAL_MODE=light node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-light
MEMBER_CASE=moments VISUAL_MODE=dark node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-dark
MEMBER_CASE=moments MOMENTS_ACCESS=restricted node handover/agent-3/scripts/member-visual.cjs /tmp/wantiss-agent3-export /tmp/wantiss-moments-restricted
```

For the Moments baseline, export the checkout before patch 0004 and set `EXPECT_WEB_VIDEO_MISSING=1` on the permitted runner. The bundled fixture is a generated one-second test clip and the test intercepts storage. Run TypeScript and configured lint from Consumer. These are browser runs with synthetic data. Native build, original-recording, hosted CMS and real backend acceptance remain separate.
