# Integrated visual readback

Consumer `f1b3e9f6d7cc11e2f7303122e028bd54f09e4c10` and Tiss Admin `fe70364206ebd069bb93c1e6fd6f70bfc37fd0a4` were refreshed from main. Consumer needed [patch 0005](../../patches/0005-skin-archive-jsx-call.patch) locally to export. These are mounted Chromium 156 runs on the Expo SDK 58 web renderer with synthetic buyer data and intercepted services.

- Personal Information passed light 390 × 844 and dark 320 × 740. The first profile read failed closed and Retry reloaded the form. A synthetic Auth sync failure after a successful profile write showed the partial-save text inside the viewport and preserved the edited name. Retry confirmed success, and the keyboard returned to Settings. [Light](integrated-personal-light-en.log) · [Dark](integrated-personal-dark-en.log)
- The integrated French Privacy header fit at 320 pixels with weight 600 in dark mode. The keyboard returned to Settings and French remained selected in Language. The integrated dark Moments viewer decoded and played the local synthetic clip and returned to the feed. Both application changes landed at Consumer `c32d53874c81f48c605456f4825d2e3856f59da6`. [Privacy](integrated-privacy-dark-fr.log) · [Moments](integrated-moments-dark-en.log)
- Agent 4’s transfer runner reproduced the missing web button role in the Wallet result on this source. It again checked that a rapid duplicate click only made one intercepted request. [Original replay](wallet-transfer-before.log)

The linked Consumer Expo project returned no available simulator sessions. The Android emulator acceleration probe reported that the current CPU does not expose VMX or SVM. Agent 4 retains installed-device acceptance. The original founder recordings remain required for the open recording comparisons.
