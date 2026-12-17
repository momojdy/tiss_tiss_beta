# December 17 Main, purchase and appearance checks

Consumer `4d8b18a0613fdf5dfe4520abeceea9c8e6c55133`. Both runs use the original test bodies.

`node --test --test-reporter=tap tests/main-home-refactor.test.cjs tests/home-design-preview.test.cjs` recorded 290 passes and 24 failures out of 314. The failures include the older Home and Me byte guards and newly observed source checks against changed Home, membership, Wallet group-buy, settings and messaging code. Some behavioral assertions also fail, including the recorded comparison return that expected Showcase and got Offers. A source match alone cannot establish runtime parity.

`node --test --test-reporter=tap tests/manual-appearance.test.cjs tests/member-profile-activity.test.cjs tests/member-profile-link.test.cjs tests/creator-analytics-date-range.test.cjs` passed 22 of 22.

Agent 4 can use the concise [failing assertion names](main-purchase-failures.log) to reproduce. Agent 2 and Agent 4 retain the shared guards. Profile Privacy and Account & Security have newer approved presentation and functional updates. Their runtime behavior should be verified at the active routes before any historical comparisons are updated. Seller comparison remains open until the approved route and price behavior are verified in a mounted test.
