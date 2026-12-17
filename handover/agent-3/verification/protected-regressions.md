# December 17 Main, purchase and appearance checks

Consumer `4d8b18a0613fdf5dfe4520abeceea9c8e6c55133`. Both runs use the original test bodies.

`node --test --test-reporter=tap tests/main-home-refactor.test.cjs tests/home-design-preview.test.cjs` recorded 290 passes and 24 failures out of 314. The failures include the older Home and Me byte guards and newly observed source checks against changed Home, membership, Wallet group-buy, settings and messaging code. Some behavioral assertions also fail, including the recorded comparison return that expected Showcase and got Offers. A source match alone cannot establish runtime parity.

`node --test --test-reporter=tap tests/manual-appearance.test.cjs tests/member-profile-activity.test.cjs tests/member-profile-link.test.cjs tests/creator-analytics-date-range.test.cjs` passed 22 of 22.

Agent 4 can use the concise [failing assertion names](main-purchase-failures.log) to reproduce. Agent 2 and Agent 4 retain the shared guards. Profile Privacy and Account & Security have newer approved presentation and functional updates. Their runtime behavior should be verified at the active routes before any historical comparisons are updated.


## Mounted purchase follow-up

Consumer `958317d4e2e87a33592b84b151aa1fb7cefeeeef`, with isolated Main candidates 0003 and 0004, ran the existing design-preview application entry in Chromium at 390 × 844. From Home the dock opened global Showcase, while the compare control on a Home item opened merchant Offers. Both returned to Home. The historical test calls `discover(original.id)` and expects Showcase. Current mounted Showcase calls `discover()`. Agent 4 can review the caller assertion with Agent 2. The broader seller and cart assertions remain scheduled with Agent 4.

The guarded group-buy component changed three FX references at `53a607b4f29193c6aa60d364f212c103021ba3d0`. The current renderer reads the authorized `wantiss_rate`. With a synthetic PHP 1,267 price, wantiss rate 50 and reference rate 68, the mounted review showed USD 25.34. It rejected an expired quote and a balance that fell at confirm, then allowed a local preview join after the fixture restored the balance. Confirm returned to the Product route and marked that group joined. Light and dark passed with zero financial mutation attempts. Agent 2 and Agent 4 retain the protected baseline and CI decision. [Light](dec17/commerce-current-light.log) · [Dark](dec17/commerce-current-dark.log)
