# Wantiss · Frenzies

**Fast PvP. Big fun.** Frenzies gives customers a reason to return between shopping visits. Learn a game quickly, practice, challenge another person, compete for a streak and build a reputation. Players should understand who they are playing, how they won and where every credit went.

**Release status — practice and previews.** All nine games support computer practice and server-backed practice matchmaking with virtual credits. Paid play, tournament registration, purchases and official rewards must stay closed until their release gates pass. No device or financial certification is implied.

This handoff consolidates the December 29, 2026 master specification, subsequent owner corrections, design reviews, implementation history and a code and database review against [main at 43d7794](https://github.com/momojdy/tiss_tiss_beta/commit/43d7794c1e4c5511e47e1e864ede726faa272c5e). Use the latest explicit owner decision when earlier notes conflict. **Current** describes observed behavior, **target** describes an agreed experience, and **open** requires a decision or evidence. A practice default is never automatic approval for cash play.

[Current experience](#current-experience) · [Design rules](#design-rules) · [Practice](#practice) · [RPS](#rock-paper-scissors) · [Koridò](#koridò) · [Ricochet](#ricochet) · [Load Lock Ship](#load-lock-ship) · [Money](#money-and-live-challenges) · [Tournaments](#tournaments) · [Rewards](#rewards-and-membership) · [Backend](#backend-and-trust) · [Release checklist](#production-checklist) · [History](#history-and-maintenance)

## Current experience

| Customer action | What works today | What remains |
| --- | --- | --- |
| Open Frenzies | Restored buyer screens, shared navigation, appearance, translations, stats and ranking reads | Validate every route on devices and verify production data sources |
| Rock Paper Scissors · ~2 min | Server practice, private picks, existing illustrated reveal, same-stake replays on all equal moves | Native and paired device tests |
| Load Lock Ship · ~4 min | Playable virtual-stake lane prototype | Playtest cargo rules and duration |
| Titato | Secret simultaneous moves, shared gold starts and turn review | Measure overtime frequency and check native rendering |
| Kwòs | Simultaneous crossings, hidden bombs and replay | Device, network and balance testing |
| Bout Tab · ~3 min | High-card opening, alternating shots, server physics, replay and Last Stand | First-shot advantage, long matches, animation and human playtesting |
| Play Koridò · ~7 min | Computer and equal-stake human practice, timed server turns, draggable walls | Native QA, fairness and reconnect testing |
| Play Gòl Gòl · ~1 min | Computer or equal-stake player practice, private simultaneous picks and animated history | Verify on physical devices |
| Play Odd-even · ~30 sec | Virtual-stake computer or human practice, private locked cards, simultaneous reveal and first to three | Device testing and latency checks |
| Play Ricochet · ~2 min | Computer and equal-stake human practice, placement, memory, aim, animated impacts and Golden Crystal | Close-finish policy, latency and competitive balance testing |
| Browse players, inbox and challenge status | Customer screens exist | Complete discovery, delivery, acceptance, expiry and real match handoff |
| Select Live or Tournament | Mode information, tier estimates and unavailable states | Trusted settlement, registration, scheduling, bracket and compliance |
| Open Shield or Pass | Offer surfaces and Shield checkout preview | Eligibility, billing, entitlements, consumption and support |

### Navigation contract

- Wantiss Home → Frenzies → Play or Challenge → **that game's lobby**. Never charge, pick an opponent, start a timer or drop the customer into a generic Demo on that first tap.
- Choose Practice (Demo), Live Challenge or Tournament. Practice is currently preselected. Show relevant information and one reachable action. Mode selection is separate from choosing computer versus human.
- Target flow after mode selection → opponent or open challenge → stake and confirmation → match → reveal or finish → result and balance → request replay or leave. Show both stakes, pool, fee where applicable, payout, profit and funds available before committing. Keep match amounts visible during play.
- On results show the opponent, outcome and reason, amount credited or lost and available balance. A human replay needs both players' consent, a new funds check and a fresh commitment. If short, show the shortfall and the correct refill route. Never auto-charge a replay.
- [App.tsx](../../App.tsx) routes the buyer catalog to [PracticeArena](../../src/features/frenzies/arena/PracticeArena.tsx) for Titato, Kwòs, Bout Tab, RPS, Odd-even and Load Lock Ship. Koridò, Ricochet and Gòl Gòl retain their existing practice services and lobbies. The old local RPS and free Odd-even demos are legacy preview code.
- Current carousel order is RPS, LLS, Koridò, Ricochet, Odd-even, Gòl Gòl and Kwòs. Cap the carousel at seven. View all includes Bout Tab and every additional game in four columns with durations on the artwork. Keep one entry per game in the shared catalog. Load Lock Ship, Ricochet and Gòl Gòl use white Challenge buttons. In All games, tap the art or label to open the lobby. Omit action buttons on these tiles. Preserve the approved game names, labels and artwork.
- [Flow preview](FLOW_PREVIEW.md), `FrenziesWorkspace`, standalone/preview entries and [flow fixtures](../../src/features/frenzies/flow) describe an earlier in-memory simulation. Do not substitute that workspace for the buyer journey or count its screens as working services.

## Design rules

**Preserve the Wantiss family resemblance.** Compare changes alongside General, Goodies, Konsoliss and the restored Frenzies home. Show screenshots in light and dark before broad visual changes. Limit edits to the requested surface.

1. Keep the home order. Header with lifetime points → trophy hero → Play now → streak and Shield → rankings → tournaments → Pass → bottom navigation.
2. The header **scrolls with the page**. Use the shared 100-unit reference (50 + 38 + 12), safe insets and room for larger type. Borderless back chevron, left-aligned title at Inter SemiBold 17/23, 18-unit gutters. Reserve the home menu's 49 units plus 10 clearance so the floating three dots never cover the lightning counter. Keep its overlay outside scrolling content. Preserve the home hairline and 20-unit lime stripe with 15-unit gap. No extra game stripe.
3. Preserve Home, Contacts, Battle, Wallet, Profile. Keep the distinctive orange animated Battle action. The proposed Games and Tournaments navigation swap was never approved.
4. Use [the existing theme, fonts and assets](../../src/theme), [shared components](../../src/components/frenzies) and FrenziesText. Inter Regular, Medium, SemiBold and Bold. The wider app loading Manrope ExtraBold does not make it the default here. Use light icons around 1.5 stroke, restrained weights, generous internal spacing and short copy.
5. Home reference sizes in layout units are hero 100 high, streak 150, rankings 200, game cards 150 × 200 with 13 gap, corner radius 20 and bottom navigation around 90. Aim for two cards and a glimpse of the next. Adapt to the device, safe areas and text scaling. Keep names, PvP badges, times, descriptions and actions legible.
6. Keep the **original pastel tournament gradients** and peach streak gradient. The owner rejected both flat replacement concepts and excessive 3D treatments. Preserve the flame. The Shield fix is a clean check inside its outline. Do not reopen the whole card redesign.
7. Keep the approved lobby's softly shaded hero and three mode cards slightly overlapping the artwork. Fan the backgrounds like `\ | /` while labels and icons stay upright. Keep the primary action within reach without routine scrolling. Allow overflow scrolling for small screens and accessibility. Choose stakes in a compact sheet over the idle arena.
8. Avoid thick outlines, heavy selected borders, shadow stacks, cards inside cards, oversized headings, paragraphs where a line will do, clipped amounts and unnecessary intermediate pages. No random replacement art, unrelated fonts or unsolicited redesign of other features.

| Token group | Values |
| --- | --- |
| Action, selection, Pass and personal ring | `#173A12` · `#B3DF4B` · `#C9F24B` |
| Light canvas, text and secondary copy | `#FFFFFF` · `#15161B` · `#6C7280` |
| Panel, hairline, flame and points | `#F7F8FA` · `#EEF0F3` · `#EE6B2E` · `#94C10B` |
| Original gradient pairs | `#F7E9C1–#F3DEA7` · `#FBDEC4–#F6B68C` · `#DBF1CB–#A9DE8C` · `#D6EAFC–#9DC8F0` |
| Additional pairs | `#FBEACB–#EFC873` · `#E9DDF7–#C1A3E8` · `#FBD9D2–#EE9C87` · `#2C2A22–#15140F` |

Preserve `RPS_thumbnail.jpg`, `LLS_thumbnail.jpg`, `Korido.PNG` and `Trophy.png` from [Wantiss assets](https://github.com/momojdy/tiss_icons_assets). Use theme tokens for dark surfaces. Appearance must follow the customer through menus, checkout, games, modals, empty states and results. Use [copy](../../src/features/frenzies/copy.ts) and [locale selection](../../src/features/frenzies/useFrenziesCopy.ts) for English, French, Haitian Creole, Spanish and Simplified Chinese. Verify native wording, plurals, decimal separators, currencies, timer labels and fallback strings. Preserve the name **Ricochet**.

## Practice

### Missed decisions

[Practice server rules](../../supabase/migrations/20270101010600_frenzies_misses.sql) · [Rollback tests](../../supabase/tests/frenzies_misses.sql)

Except in RPS, two consecutive misses by the same player or three total in the match forfeit the game. Only a valid action resets that player's consecutive count. Opposing turns, reveals, replays and optional actions do not count. Quitting forfeits immediately. Each new match starts at zero.

A shared miss awards no points. Two consecutive shared misses cancel and refund both virtual stakes. If both players reach a forfeit threshold together, refund both. A first miss can still cost the match through normal scoring, crossing, elimination or a scheduled collapse.

For required placements, opening card picks, shooting or movement order choices and the Kwòs final parity pick, keep locked choices secret where applicable and allow one 15-second extension. Missing the extension counts again. Never generate a human move. Optional crystal repositioning can expire without a penalty.

**Bout Tab calibration.** The high-card winner chooses shooting order. Each turn allows 15 seconds. Resolve elimination after the shot settles, then shrink after shots 3, 6, 9 and 12 if both sides remain. A double elimination costs the shooter the match. Last Stand checks puck centers. With the shorter launch (seed 24491), first shooters won 173 of 300 accurate matches and 141 of 300 casual matches. 24 reached Last Stand. Test with human players before judging balance.

Practice credits have **zero cash value**. They can be staked, won, lost and replenished for free. Never withdraw, transfer, redeem, shop with them, charge a card, join paid tournaments or touch the real Wallet. Clearly label computer opponents. Never present samples, bots or unavailable people as online humans.

| System | Current behavior |
| --- | --- |
| Titato, Kwòs, Bout Tab, RPS, Load Lock Ship, Odd-even | [Server practice](../../supabase/migrations/20270101010000_frenzies_practice.sql), one balance per account and game, initially 10, free +10 refill up to 1,000. Stakes from 0.01 to 1,000 in hundredths, limited by balance. The old session balance is separate |
| Koridò, Ricochet and Gòl Gòl | Separate authenticated server accounts per game, each starting at 10, +10 refill up to 1,000. Practice stake range 0.01–1,000 within available funds, up to two decimal places |
| Economics | Equal stakes, zero fee. A 2-credit stake per person pays 4 total to the winner, a gain of 2. Loser loses 2. A returned stake earns nothing |
| Human queues in practice | Same stake, wait up to 60 seconds, cancel or expire unmatched for a refund. Resume an active match, resign or acknowledge a result. Playing again starts a fresh search and does not reserve the last rival |

**Open** — decide whether to unify balances, how to migrate them, starting amount, refill, limits, difficulty and challenge expiry. Add real online availability, direct invites, open offers, acceptance and same-opponent replay. Do not inherit the seven-day Live policy. Keep practice out of official streaks, paid rankings and valuable rewards pending explicit eligibility approval.

## Rock Paper Scissors

[Practice controller](../../src/features/frenzies/arena/PracticeArena.tsx) · [Match logic](../../src/features/frenzies/rps/practice.ts) · [Hand renderer](../../src/features/frenzies/rps/IllustratedHand.tsx) · [Motion](../../src/features/frenzies/rps/motion.ts) · [Earlier game screen](../../src/screens/Frenzies/FrenziesRpsGameScreen.tsx)

### Customer sequence

1. Choose a computer or an equal-stake player. Select a quick amount or type a localized decimal. Confirm the virtual return and profit. Play again always requires a fresh confirmation.
2. After confirmation start at **1:30**. Show identities, avatars, status, timer, three choices and the virtual-only disclosure. One tap locks the move. Highlight the chosen card softly. Keep both arena fists closed. A computer always picks a valid random move and can never forfeit.
3. Both fists idle visibly, then shake **up and down together exactly three times** on 3, 2, 1. Use one native vertical driver with increasing amplitude. No forward punching, sliding together or premature reveal.
4. After the third shake, reveal both independently. Rock remains closed. Paper unfolds four fingers with a natural thumb. Scissors extends index and middle into a V while the others stay curled. Hold long enough to read both gestures before overlaying the result.
5. Show win, loss, replay, cancellation or forfeit and both choices, using a missing choice for timeout. Show credit impact, Play again and Back to practice. Reset timer, choice lock, result and both fists. Prevent a stale timer or animation from finishing the next round.

| Your choice ↓ / Rival → | Rock | Paper | Scissors |
| --- | --- | --- | --- |
| Rock | Tie | Loss | Win |
| Paper | Win | Tie | Loss |
| Scissors | Loss | Win | Tie |

The server commits the computer pick before collecting the player choice. Every equal pair of gestures automatically starts another 60-second RPS round with the same held stake after the reveal. There is no limit on gesture ties. No numbers, cards or additional entry. The first double timeout also uses that retry. A sole submission wins by forfeit. No paid settlement or leaderboard award.

**Unapproved paid proposal** — both select privately within 90 seconds. If exactly one chooses, that player wins by forfeit. If neither chooses, offer a single 60-second retry. If neither chooses again, both lose. If both choose, use the table. The proposed transfer of both forfeited stakes to Wantiss has no legal or settlement approval. Never extend that proposal to practice or tournament pools.

**Open** — rounds per match, scoring, post-match rematch treatment, acceptance deadline, one-sided acceptance or refusal, disconnect and reconnect, early exit, tournament advancement and financial treatment of all exceptional outcomes.

### Artwork acceptance criteria

- The latest owner correction makes **Rock the rest pose**. The earlier distinct relaxed Neutral sequence and six transitions through it are historical. Do not bring back open resting hands.
- Opponent enters from upper left with red band, player from lower right with blue. Use opposite hands large enough to occupy the corners. Keep fingers, knuckles and bands readable and wrists anchored. Avoid cropping gestures or obscuring identities.
- Preserve matte brown illustrated 2.5D shading, anatomy, naturally short unpolished nails, straight believable thumbs, continuous palms and a fine index–middle finger separation. Inspect the tiny crease on a light background. No fused fingers, wide gaps, dislocated joints, white halos or changing texture.
- Current [local assets](../../src/features/frenzies/rps) are independent `computer.webp` and `player.webp` sprite sheets. Each 5 × 5 sheet uses frame 0 for the fist, 1–12 for Paper and 13–24 for Scissors, with 30 ms steps. Test loading and animation on physical devices, including replay, reduced motion and slow frames.
- No green, emoji, primitive SVG or CSS arena hands, still swaps, crossfades, hard cuts, crude morphing, glossy clay, photorealism or full 3D. No combined movie that locks both players into a single pairing. Use the approved art and get visual approval of an interactive preview before replacing it.

**Asset history** — the earlier selected `ecfbdf00-4950-44b5-80a4-a5e12623f602.mp4` was 562 × 512, 121 frames at 30 fps. The conversation records `Frenzies_RPS_hands_transparent` APNG, MOV, WebM and PNG ZIP derivatives. Availability, alpha, independent extraction and all six original transitions remain unverified here. Do not claim these are the shipped sheets. The dark `c30f1db1-99bf-41b9-aa22-43d79695035e.mp4` and CSS-only `frenzies_rps_mockup.html` were rejected. If revisiting that source, inspect frame by frame, report missing transitions and demonstrate all nine pairings interactively before integration.

## Practice screens

These isolated mobile web captures use practice fixtures. Odd-even uses numbered cards on the home tile and lobby. The black title and subtitle sit above Challenge. In the Koridò reveal, lime identifies you and peach identifies your rival. A shared pick shows both players on one card.

![Odd-even home thumbnail](screens/OddCard.png)

| Opening draw | Simultaneous reveal | Odd-even lobby | Odd-even practice |
| --- | --- | --- | --- |
| ![Draw](screens/KoridoDraw.png) | ![Reveal](screens/KoridoFlip.png) | ![Lobby](screens/OddLobby.png) | ![Game](screens/OddGame.png) |

### Gòl Gòl

[Home card](screens/GolCard.png) · [Lobby](screens/GolLobby.png) · [Kits and stake](screens/GolKits.png) · [Save replay](screens/GolSave.png)

| Striker | Goalkeeper |
| --- | --- |
| ![Striker](screens/GolShot.png) | ![Goalkeeper](screens/GolKeeper.png) |

These captures use isolated Expo web screens with local practice data and simulated phone insets. The six targets follow the inner edges of the painted goal in stadium.png. Keep the tint and divider lines behind the keeper. Reserve the bottom inset outside the keyboard handler so confirmation and history stay clear of the iPhone home indicator. Kit selection changes the local view. Your rival wears the contrasting kit. There is no country selection or national branding.

- Select computer or player, choose a jersey and confirm a virtual stake. Equal-stake matchmaking expires after 60 seconds. Cancellation while waiting returns the stake. Leaving an active match via Resign awards it to the other side.
- Read the goal from left to right, top row first. For taps 1 through 6 the keeper protects 124, 123, 236, 145, 456 or 356 respectively. Each covers three zones and each shot is covered by three choices. The same camera is used on both sides.
- Each side locks one private choice within [15 seconds](../../supabase/migrations/20261231150000_gol_pick_window.sql). A covered shot awards the keeper one point. Otherwise the striker scores. Swap roles after each point. First to three wins in at most five scored rounds. Computer practice preselects a zone. Human outcomes use only the two picks and deadlines.
- A single missed pick awards the opponent a point. Two missed picks in the same round trigger a 15-second retry. A second double miss cancels and returns both stakes. These are practice defaults only. There is a three-second reveal break after each scored round.
- Tap history during play for a diagram. The clock continues. After the match, tap a round for slow motion. Play again returns to stake confirmation and starts a new search for human practice.
- [Migration](../../supabase/migrations/20261231140000_gol_practice.sql) is active on hosted Wantiss and requires Supabase Auth, the existing profiles table and pg_cron. Hosted rollback checks passed for both practice modes. The lobby hides credits and refill controls when the server is unavailable. Run [rollback tests](../../supabase/tests/gol_practice.sql) on an isolated database. Clients call only gol_practice. Private game rows retain picks. RLS and revoked table access protect them. Practice starts at 10 virtual credits with a 10-credit refill up to 1,000. Credits are separate from the Wallet and other games. The practice winner receives both stakes. Paid modes remain closed.
- Verify native animation timing, small devices, accessibility, reconnection, concurrency and deployment before releasing. Review profile visibility and game retention before production.

### Odd-even

Keep the illustrated cover, shared angled mode tabs and lighter Inter text. Practice offers computer or human matchmaking with equal virtual stakes and no fee. Duel and Tournament show availability information only. Each player secretly locks 1–4 in eight seconds. The sum awards a point to Odd or Even. First to three wins. A single miss awards the opponent one point. A shared miss repeats the round.

## Koridò

A red exclamation point marks a legal destination that immediately loses by third repetition. The server projects only those squares for the active player, keeping the full position history private. Repetition includes both positions and the next player to move. Changing the walls resets the count.

[Rivaj game and board](../../src/features/frenzies/korido) · [Client service](../../src/services/koridoPractice.ts) · [Server rules](../../supabase/migrations/20261231093000_korido_rivaj_demo.sql)

- [Opening draw](../../supabase/migrations/20261231104841_korido_opening_draw.sql) for new computer and human practice games. After pairing, each player privately picks a shared card within 30 seconds. The computer commits before user input. Both cards flip together. The higher human card can choose to move first or second for 15 seconds. A missed order choice gets the shared grace period. A winning computer starts after the reveal. A tie reshuffles with 5 → 7 → 9 → 11 → 13 → 14 cards, repeating 14 on further ties. The fourteenth card is a Joker and beats all numbers.
- Opening picks follow the shared grace rule. The board has its own 30-second turn timer. The draw distributes the opening opportunity, while the strategic value of moving first still needs playtesting. Older clients use a separate queue. [Rollback tests](../../supabase/tests/korido_opening_draw.sql) cover privacy, tie escalation, Jokers, timeouts and computer opening.
- Race across a 9 × 9 grid. Each pawn starts in the middle of its own edge. Orient the local player at the bottom and highlight the top goal. First to the other edge wins.
- Spend one turn moving or placing a two-cell barricade. Each player starts with ten. Move one open orthogonal square. Jump an adjacent rival when clear. When the jump beyond is blocked, use legal diagonals around the rival.
- Walls cannot overlap, cross, extend outside the board or remove either player's final route. Show valid destinations and soft red invalid previews. Server revalidation is final.
- Drag from inventory and snap to a junction, or tap Place wall and choose a junction. Drag to adjust, tap preview or Rotate to turn, cancel freely, and confirm with Place. Only accepted placement spends stock. The clock keeps running during preview.
- **30 seconds per turn**, including time off screen. The first missed move passes the turn without moving the pawn or spending a wall. No tie. Current practice also assigns a loss on resignation, no legal movement with no walls left, or creating the third occurrence of a position with the same side to move. Review these edge rules before paid use.
- Mint and Amber by day, Forest and Lime by night. Borrow the Rival atmosphere only. Keep the board readable amid palm, bird, star, moon and ripple details. Animate pawn movement and accepted walls. Respect reduced motion. Optional native ExpoHaptics feedback must degrade gracefully. A mandatory `expo-haptics` import previously broke Metro.
- Before release verify both orientations, edges, jumps, last-route protection, repetition, empty stock, double submission, server deadlines, animation and drag versus scroll on iOS and Android. Review originality and rights before commercialization. Cosmetic boards, pawns, walls, badges and effects must confer no advantage.

## Ricochet

[Lagoon artwork, arena, controller and physics](../../src/features/frenzies/ricochet) · [Client service](../../src/services/ricochetPractice.ts) · [Server rules](../../supabase/migrations/20261231110000_ricochet_demo.sql)

The customer name is **Ricochet**. Use the first tropical concept with flatter illustrated golden rails, teal water, warm arch, palms and a crystal. Keep depth subtle. Both humans play the same timed phase so neither inherits a first turn advantage. Use memory, aim and rebounds. Avoid distance scoring, elaborate bidding and endless rematches.

### Current practice sequence

| Phase | Customer rule |
| --- | --- |
| Setup · 30 s | Drag five crystals anywhere within the legal area and confirm Ready |
| Memory · 6 s | Study the opposing layout. The opponent's crystals then disappear. Your own remain visible |
| Aim · 20 s | Drag toward the intended path, farther for more power. Release before the shared deadline. Show a partial guide and visible fractional countdown. Normal shots can hit directly or rebound up to four times. At most one crystal is destroyed per shot |
| Reveal · 5 s | Animate the server-recorded path, impact, fragments and score. Show times to hundredths. A fired miss differs from failing to shoot |
| Reposition · 20 s | Anyone who lost a crystal can rearrange all survivors. Repeat the memory and shooting phases |
| Finish | First to three destroyed wins. If both reach three in the same round, compare elapsed time through impact. Faster wins when the difference exceeds 100 ms. Otherwise enter Golden Crystal |
| Round limit | After seven normal rounds the higher score wins. Equal scores enter Golden Crystal. A missed shot scores nothing and counts toward the shared forfeit limits |

### Golden Crystal

1. Place one target in 20 seconds, memorize for 6 seconds, then race for up to 45 seconds. **Direct hits do not count.** At least one rebound is mandatory. Retry independently after misses.
2. Every two failed shots give the rival one defensive action. Choose an absorbing corner shield or a reflecting barricade. One active defense per side, replacing the last. Never enclose or cover the crystal. Verify every legal layout remains hittable.
3. Reveal the target after 15 seconds and clear defenses after 30. The first valid impact wins. Hits within 100 ms restart Golden Crystal under the original stakes. Repeat until there is a decisive result or an inactivity or resignation outcome.
4. On expiry compare cumulative normal hit times. Lower wins if separated by more than 100 ms. Otherwise replay Golden Crystal again. If either side never fired, apply the shared miss rule and repeat the aim window if still active.

**Open for competition** — the seven-round cap, expiry comparison, close-finish margin and refunds are provisional. Two minutes is an estimate. Confirm the total duration and an advancement rule for every no-winner case. The server uses arrival time and simulated flight time. No client backdating. The practice opponent gets one aim without trial shots. Arrival order alone is unfair. Test clock manipulation, unequal latency, polling jitter and simultaneous hits before approving any stake of real value. Verify placement expiry and unsent changes, hidden-coordinate exposure, recorded memory frames, Golden shot visibility, defense reachability and balance across skill levels.

## Load Lock Ship

Practice prototype. Both players secretly choose one of three lanes to load and one rival lane to lock. Confirm both within 15 seconds. An unblocked load ships one crate. A sole pick wins one crate. A shared miss repeats the round. First to three or leader at seven rounds wins. Equal scores at the target or limit get one extra round with the same stake. Still equal returns both stakes.

## Titato

Server tests cover 48 possible triples in both colors, including all three gold positions, and all four Last Line combinations. In a separate 100,000-game synthetic run across 25 policy pairings, 25,076 reached overtime and 2,572 needed Last Line. Identical move sequences can still force Last Line. These frequencies do not predict human play.

Open View all and select Titato. Players stake equal practice credits. Each has 15 seconds to confirm an empty tile on the same 5×5 board. The server keeps both picks private until resolution. In computer practice the computer commits first. A missed turn skips the move under the shared strike policy.

Different picks place X and O. Identical picks create one permanent gold tile. Each contiguous triple scores one point, including overlaps. Count right, down, down-left and down-right. Gold can replace only the first symbol along one of those arrows. For example, gold followed by three X marks scores two lines for X.

Compare totals after round eight. If level, play up to four extra rounds, stopping when scores differ. If still level, Last Line asks each player for a hidden horizontal or vertical line. Matching directions award X the win. Different directions award O the win. An incomplete Last Line retries subject to the same strike limit. A double disqualification refunds both stakes. Watch replay steps through revealed moves without entering a new match.

See the [practice migration](../../supabase/migrations/20270101010900_frenzies_titato.sql) and [SQL regression tests](../../supabase/tests/frenzies_titato.sql). Measure seat balance, missed turns and Last Line frequency before considering competitive use.

## Kwòs

[Game](../../src/features/frenzies/arena/kwos/) · [Server rules](../../supabase/migrations/20270101010400_kwos.sql) · [Rollback tests](../../supabase/tests/kwos.sql)

- Both players have 25 seconds to lock four bombs on the opposing half and one at home. They have [25 seconds](../../supabase/migrations/20270101010500_kwos_clock.sql) per simultaneous move and for the deciding pick. A missed move leaves the pawn stationary without retriggering bombs or using a sideways move.
- Enter anywhere on the nearest row. Move forward, diagonally forward or sideways, with three sideways moves per crossing. Players can share a tile. No hints reveal opposing bombs. Your visible bombs are safe for you in Classic. An opposing bomb disappears on impact and rewinds two successful moves, stopping at the start.
- First across wins. On a simultaneous finish fewer hits wins. If equal, play Sudden Death for the same stake. Place five away and two at home. All bombs disappear from view after setup and send either player back to the start on impact. Each resolved move awards one lead point to the player farther across, if any.
- On another simultaneous finish compare hits, then lead points. If still equal, both privately choose 1–4. An odd sum awards seat one the match, an even sum awards seat two. Review the revealed layouts and move history after play.
- Hosted SQL assertions passed in a rolled-back transaction. Isolated Expo web tests exercised computer practice and two player sessions through the final tiebreak and replay using a local database. Test real devices, reconnection, latency, accessibility and competitive balance before considering broader release.

## Bout Tab

[Client and art](../../src/features/frenzies/arena) · [Rollback tests](../../supabase/tests/frenzies_arena.sql)

- Three disks each. Koridò-style shuffled high-card opening, 30 seconds to pick. Ties expand the shared deck up to 14 and repeat until distinct. Required choices use the shared grace period. The higher card chooses shooting order within 15 seconds. A missed shot spends the shot and preserves scheduled collapses. The practice computer chooses first.
- Pull back at least 10% and release within 15 seconds. The server validates ownership, turn, revision and power. The [power curve](../../supabase/migrations/20270101011000_frenzies_phase_one.sql) caps unobstructed travel at 95 units on shot one and 190 units afterward on a 400-unit table, regardless of seat. Integrate at 60 Hz, replay at 30 frames per second. Seat two sees a rotated court. Disks leave when the center crosses the edge. The computer aims at a target with the smallest horizontal offset with no search.
- Resolve the moving disks first. If both colors remain, shrink after shots 3, 6 and 9 to 85%, 68% and 50% of the original dimensions. After shot 12 only centers inside the radius-16 mark survive. Disk radius is 20. The shooter loses simultaneous elimination, including on the collapse. Terminal shot replay is available before returning to the lobby.
- Run `BOUT_TRIALS=100 node scripts/frenzies-bout-sim.cjs` with @electric-sql/pglite 0.6.4 available locally. Seed 24491 alternates starting seats. The actual SQL physics gave first shooters 49 wins with accurate aim at random targets, 50 with casual aim and 45 aiming at nearest targets per 100 matches. The nearest-target strategy produced 40 double eliminations. The shooter loses those. These are synthetic results. Human strategy, latency and balance still need playtesting.
- Access checks prevent direct account edits, stale moves and opponent pick reads via the arena API. Private action timestamps support review. They cannot distinguish a human from a player using outside assistance. No automatic accusations or sanctions.

## Money and Live Challenges

### Four separate records

| Record | Meaning and invariant |
| --- | --- |
| Wantiss Wallet | Real available and locked funds. A hold prevents spending, withdrawal or another commitment |
| Demo balance | Free, nonconvertible virtual credits isolated from the Wallet |
| Wantiss Points | Universal eligible spendable rewards from across Wantiss, subject to redemption rules |
| Lifetime Frenzies Points | Historical Frenzies achievement shown by the header lightning icon. Never decrease on spending or expiration |

A player who earned 1,500 lifetime points and redeemed 500 eligible points still sees 1,500 in Frenzies. Their spendable total depends on the universal ledger. No direct points-to-cash withdrawal.

### Live 1v1 target

1. Find an eligible online opponent for a direct challenge or publish an open challenge. Support any permitted stake above or equal to the game minimum, independent of tournament tiers.
2. Disclose the full quote before either player commits. Place the creator's stake on hold atomically when an open offer is created. On acceptance verify eligibility and available funds, accept once and lock the same amount for the opponent. Never let two acceptors win the race.
3. An unaccepted open offer expires after **seven days**. Release the entire hold once. Wantiss earns nothing on expiry.
4. Provide a match confirmation with game, mode, both identities and avatars, individual stakes, combined pool, fee, winner return, profit and clear confirm/cancel controls. If funds are short, show the deficit and eligible Wallet cash-in path. No Demo refill here.
5. For a normally completed match Wantiss receives **10% of both stakes combined**. Winner receives 90% including their own stake. Loser receives zero. Two $5 stakes make $10 gross, $1 fee, $9 return and $4 winner profit.
6. Settle once on the server, show a receipt and update available funds before replay. Build cancellation, refunds, disputes and reconciliation before opening.

**Open** — per-game minimums and maximums, currencies, precision and rounding, direct offer expiry, cancellation before acceptance, exact confirmation cutoff, failed confirmation, draws, no-shows, disconnects, early exits, rematch and special forfeits. Never infer payment rules from the practice engine.

## Tournaments

**32 players is the owner's explicit correction.** Discard both 24-player fallbacks and the older 16-player spec. Five single-elimination rounds with 16 + 8 + 4 + 2 + 1 = 31 matches. Randomly pair remaining participants each round. One champion, no consolation bracket or second chance. Standard fee is **10%**, superseding 20%.

| Entry | Gross displayed | Fee | Winner receives | Availability |
| ---: | ---: | ---: | ---: | --- |
| $1 | $32 | $3.20 | $28.80 | Core proposal |
| $5 | $160 | $16 | $144 | Core proposal |
| $20 | $640 | $64 | $576 | Core proposal |
| $50 | $1,600 | $160 | $1,440 | Confirm |
| $100 | $3,200 | $320 | $2,880 | Confirm |
| $500 | $16,000 | $1,600 | $14,400 | Confirm Ultimate |

- Show joined/32 and gross pool during filling. **No countdown while filling.** Display the blinking active-match indicator only for real running matches in that tier. Hide zero. Never use registrations, hardcoded activity or fake urgency.
- Close registration atomically on the 32nd eligible entry. Immediately open another instance of that tier. Multiple instances can coexist. Assign a future start, notify entrants and only then show a countdown. Disclose fee and actual winner payout before entry.
- Carry the unanimity rule through to the new capacity. If all 32 are online anywhere in Wantiss, offer an early start by push and in-app notifications only. No SMS. Allow five minutes for **32/32 yes**. Start immediately if unanimous. Otherwise keep the schedule. At most two attempts per tournament per day.
- A scheduled no-show forfeits the tournament. Their entry remains in the pool without refund. Resolve attendance grace, technical exceptions, opponent advancement and double absence before launch.
- **Open** — supported tiers, scheduling policy, registration cancellation, presence timeout, voting reset timezone, retry handling, pairing audit, game-specific draws, interruptions and prize disputes. Validate the 32-player engine end to end. A 32 default and a payout preview do not establish a working tournament.

## Rewards and membership

### Streaks and rankings

- Five consecutive eligible wins earn **100 Frenzies Points**. Display actual streak, progress, wins remaining and protection status. At four wins show one remaining. Issue exactly once per eligible milestone, including lifetime and applicable spendable entries. Decide whether ten uninterrupted wins earn another award, which modes qualify and how ties, forfeits and refunds affect progress.
- Scroll rankings vertically. Show rank, photo, name and streak or wins. Pin You only while the real personal row is outside the viewport. Suppress duplicates as soon as it reappears. Only the customer's avatar gets the lime ring. Preserve the empty personal row and “Be the first to climb the leaderboard.”
- Prefer uploaded photo then generic person icon. Some rows use initials first. Reconcile that difference. Confirm ranking metric, minimum eligibility, tie-breaks, season resets and privacy. No uncapped ranking bounties.

### Streak Shield

Original rule — offer **$0.25 before the fifth match at four wins**. Protect one eligible loss without changing it to a win or refunding the stake. No consecutive use. The next match must be unprotected. The original proposal resets monthly and does not accumulate.

**Conflict requiring owner decision** — historical home copy suggested availability before the first win and use at any time. The restored [offer](../../src/screens/Frenzies/FrenziesGetStreakShieldScreen.tsx) illustrates 1 for $0.25, 5 for $1, 10 for $1.75 and 25 for $4. Selling packs conflicts with non-accumulation. Purchases remain unavailable. Decide single versus bulk, eligibility, when a shield is spent, what happens after a protected win, unused duration, reset boundary and Pass interaction before billing.

### Frenzies Pass

Target **$3.99 monthly** with one free $1 tournament ticket, one larger tournament discount, one Shield and 20 Frenzies Points. Tickets, discounts and Shields reset monthly without stacking. A $5 or $20 tier discount, approximately $0.20 of eligible rewards value and 90-day spendable point validity were discussed. Confirm discount, tiers, validity, renewal, cancellation, restore purchases, refunds, grace period and benefit consumption. Expiration must leave lifetime points intact.

### Business constraints

Revenue can come from completed-match and tournament commissions, Pass, eligible Shield purchases, future cosmetics and special events. No pay-to-win advantages. The historical $7,545 monthly example was illustrative gross revenue ($3,000 Live, $2,400 tournaments, $1,995 subscriptions and $150 Shields). Recalculate using actual participation and 32-player economics. Deduct reward costs, discounts, free tickets, taxes, payment and store fees, infrastructure, fraud, refunds, chargebacks, compliance and support before judging profitability.

## Backend and trust

React Native, Expo and TypeScript handle interaction, navigation and rendering. Supabase handles authentication, persistence and trusted operations. FlutterFlow and Firebase are historical. Preserve the current stack. Do not award money, competitive wins or rewards on client authority.

### Observed at review

| Integration | Evidence and limits |
| --- | --- |
| Home | Reads `frenzies_player_stats` including `lifetime_points`, `current_win_streak`, `streak_shield_available`, `streak_shield_owned` and `streak_shield_active`. Verify freshness and policies independently |
| Reads | `frenzies_get_leaderboard` executable by authenticated users. `frenzies_get_tournaments` executable by anonymous and authenticated users. Review public scope and returned fields. Tournament default capacity 32 |
| Practice | `korido_demo` and `ricochet_demo` executable by authenticated users, denied to anonymous users. Separate private `rivaj` and `lagoon` state. Deadline jobs `korido_demo_deadlines` every 5 s and `ricochet_demo_deadlines` every 2 s were active. Sweep cadence is separate from the actual turn deadline |
| Safety gates | Player and anonymous execution disabled for legacy `frenzies_activate_streak_shield` overloads, `frenzies_buy_streak_shield`, `frenzies_offer_streak_shield`, `frenzies_join_tournament`, `frenzies_ensure_open_tournament`, `frenzies_record_match_result` and `frenzies_resolve_match` |
| Verification boundary | Read-only catalog inspection of defaults, job schedules and grants. This does not prove correct RLS, live job success, safe function bodies, settlement or two-device reliability |

See the [first](../../supabase/migrations/20261229114152_frenzies_32_player_preview_safety_gate.sql) and [second](../../supabase/migrations/20261229115311_frenzies_32_player_preview_safety_gate.sql) safety-gate records. Respect migration history. Do not manually replay migrations or reopen legacy grants to make a button work.

### Required production design

- Authenticate each action, verify participant identity, eligibility, funds, phase, version and server deadline. Reject stale moves, repeated joins and duplicate requests. Use row locks, unique constraints and idempotency keys. Resume from the authoritative match after reconnect. Current practice clients poll and refresh on return. Test missed updates and out-of-order responses.
- Apply least-privilege grants and row-level security. Keep secrets off devices. Review privileged functions, fixed search paths and private schemas. Keep RPS choices secret until both lock or time expires. Never trust a submitted winner. Avoid leaking hidden targets or moves in logs, responses or notifications.
- Keep auditable integer minor-unit ledgers. Reserve, release, settle, reverse and reconcile atomically. One terminal outcome per match, one payout per winner, one award per milestone. Preserve the match, accepted terms, fee version and immutable transaction references. Recover safely after crashes and duplicate webhooks.
- Model player profiles and presence, game configuration, demo accounts and transactions, direct/open challenges, Wallet holds and entries, matches and private moves, tournament tiers/instances/participants/pairings, early attempts and votes, streak history, reward entries and expiry, Shields, subscriptions, benefits, notifications and audit events. This is a responsibility list, not a claim that all tables exist.

## Production checklist

Use the gates in order. A practice release can be assessed independently while paid operations remain disabled. Track the owner, build, migration version, devices, evidence and unresolved failures for each gate.

### 1. Baseline and product decisions

- [x] Restore the original buyer screens and shared components, scrolling header, artwork, theme and localized flow.
- [x] Add stake-first RPS computer practice, Koridò and Ricochet practice services, and 32-player preview safeguards.
- [ ] Resolve every **open** rule above and version the customer terms. Prioritize Shield eligibility, balances, PvP timing, rematches, tournament advancement and all cases with no winner.
- [ ] Remove or clearly gate duplicate cards, stale examples, placeholder challengers and unsupported CTAs. Finish LLS or explicitly exclude it from launch. Confirm artwork rights and availability.

### 2. Practice and real human play

- [ ] Test clean installs, upgrades, logout/account switches, offline, background/resume, reconnect, expiry and app termination. Verify no credits leak between identities, modes or games.
- [ ] Run two independent authenticated devices through queue, simultaneous acceptance, cancellation, no opponent, refund, turn expiry, resignation, result, replay and insufficient balance. Confirm exactly one debit and terminal settlement per player.
- [ ] Finish real RPS PvP, challenge lifecycle, privacy and replay. Verify every RPS pairing and both timeout paths, Koridò legality and decisive end states, Ricochet hidden placement, impact timing, misses, Golden defenses and refunds against the server.
- [ ] Test small and large iPhones and Android devices, slow hardware, safe areas, screen readers, touch targets, contrast, reduced motion, large text and all five languages. Capture light/dark screenshots and actual gameplay recordings. Check animation frame pacing, memory, asset loading and battery use.
- [ ] Fix or disposition lint warnings. Run standard project checks and release builds from a clean checkout. Verify dependency compatibility, native modules and rollback on the exact shipped runtime.

#### Practice recovery verification

Phase three covers the eight active practice games. Load Lock Ship remains outside this pass. The [session tests](../../tests/frenzies-practice-session.test.cjs) simulate delayed reads, duplicate taps, uncertain writes, background and resume, unmount and clock conversion. The [database suite](../../supabase/tests/frenzies_recovery.sql) uses synthetic identities in a disposable database and rolls back. It checks role permissions, duplicate queue entry, spectator isolation, repeated resignation and settlement. The tests run sequentially. They do not establish behavior under concurrent transactions.

To reproduce the RPS recovery check in a local build, start with 10 virtual credits, submit a 1-credit computer match and drop the response after the server accepts it. Let sync recover the board. Expect one start request and a balance of 9. Repeat with two physical devices and real background suspension before release.

Outstanding checks include native suspension, device clock changes, two-device network contention, independent access review, bot and collusion controls, fairness measurements and legal clearance. The client cannot authorize payouts or validate its own timing for paid competitions.

### 3. Competitive integrity and legal clearance

- [ ] Obtain jurisdiction-specific legal and payment-provider approval before accepting real funds. Assess chance versus skill, especially RPS, licensing, age, identity, location, responsible play, self-exclusion, limits, disclosures, taxes, store rules and the proposed double-forfeit retention.
- [ ] Review fairness with clock skew, lag, backgrounding, late packets, retries, bots, collusion, multiple accounts, farming, automated play and manipulated clients. Establish detection, review, appeal and privacy/retention policies.
- [ ] Test access controls as anonymous, participant, unrelated customer and service. Verify no direct balance writes, private move reads or unauthorized settlement. Conduct independent security review.

### 4. Funds, rewards and tournaments

- [ ] Build and reconcile Wallet holds, acceptance, seven-day expiry, refunds, payment failures, insufficient funds, disputes and reversals. Race acceptance against expiry and concurrent spending. Verify gross = payout + fee and zero revenue on unaccepted holds.
- [ ] Simulate 32 entrants plus competing final registrations, automatic new instances, all 31 matches, simultaneous tiers, no-shows, interruptions and payout. Test 31/32 versus 32/32 votes, five-minute expiry, two attempts, timezone reset, duplicate delivery and no SMS.
- [ ] Verify ranking visibility, streak resets, repeated milestones, Shield consumption, Pass renewal and expiration. Test duplicate events, expired benefits and historical totals. Reconcile costs and approve unit economics.

#### Phase four local verification

Run `node scripts/frenzies-review/run.cjs` from the repository with Node 24, the `pg` driver (tested with 8.23.1) available through Node resolution and PostgreSQL 17 tools `initdb`, `postgres` and `pg_ctl` on PATH. Run as a non-root user. The runner creates a disposable private cluster with TCP disabled and a temporary Unix socket. It needs no hosted credentials. Keep the SQL fixture outside migrations. For example, with PostgreSQL installed locally:

```sh
review_deps=$(mktemp -d)
npm install --prefix "$review_deps" --no-save pg@8.23.1
NODE_PATH="$review_deps/node_modules" node scripts/frenzies-review/run.cjs
node --test tests/frenzies*.test.cjs
```

The runner checks two independent layers.

- **Repository practice functions.** It loads the local practice migrations through `20270101011000` with synthetic identities and skips scheduling cron jobs. It runs the recovery SQL suite, then makes two PostgreSQL connections compete for a single entry and later a single resignation in each game. It checks actual lock contention, one debit and one winner credit. Repeat the run against newer migrations before relying on it for another release.
- **Fictional accounting and brackets.** The separate fixture exercises insufficient funds, failed reservation rollback, competing spends, seven-day expiry, acceptance and repeated settlement. Each of eight brackets has a contested final seat, an independent second tier, automatic replacement instance, a scheduled time and unique votes. It checks 31 versus 32 approvals, the five-minute cutoff, two daily attempts, a new day, interrupted rounds, attendance, 31 results, duplicate final delivery and a single payout. The 100-unit entry yields a 3,200-unit pool, 320 fee and 2,880 return. All balances, holds and fees must reconcile. The runner injects results. It does not play matches or establish game fairness.

UTC, attendance inputs, pairing and schedule are test fixtures only. Two absent players leave the fixture unresolved. The preview tests cover duplicate Pass receipts, insufficient funds, a single ticket and Shield, and separate lifetime and available points. Production ranking, repeated streak awards, Shield consumption, subscription renewal, expiration, disputes, reversals, notification delivery and real payment integration remain open. Review all integrity and legal gates before enabling paid operations.

### 5. Operations and rollout

The [practice operations runbook](OPERATIONS.md) covers the eight-game local load test, per-game admission pause, support query, deadline recovery and rollback. The local drill passed. Hosted database monitoring is active. External alert routing, native device validation and release approval remain open.

- [ ] Load-test matchmaking, polling, presence, votes and settlement. Monitor queue age, deadline job failures, stale matches, abandoned holds, duplicate rewards, credit discrepancies, crashes and latency. Establish alert thresholds and named responders.
- [ ] Rehearse backup restore, migration rollback, emergency feature disablement, stuck-match recovery and customer support with transaction receipts. Preserve existing balances and settle or refund in-flight commitments.
- [ ] Release gradually with separate controls for practice, Live, tournaments, rewards and purchases. Review evidence with product, engineering, operations and legal before enabling each money path. Never treat a merged commit, mockup or preview as launch approval.

### Reproducible checks

Run from the application root with the repository's supported environment. See [AGENTS.md](../../AGENTS.md) for the current Expo workflow.

```sh
node --test tests/frenzies*.test.cjs
python scripts/frenzies-restore-original.py --check
npx expo lint
npx tsc --noEmit
```

Run [Koridò SQL tests](../../supabase/tests/korido_demo.sql) and [Ricochet SQL tests](../../supabase/tests/ricochet_demo.sql) against an isolated migrated test database. Earlier work recorded rollback SQL checks, mobile web fixture sessions and 512 Koridò wall comparisons. [Restoration manifest](ORIGINAL_DESIGN_RESTORED.json) and [earlier verification](VERIFICATION.json) are scoped historical evidence. The snapshot check protects recovered files only.

At this documentation review, 72 Frenzies tests and the restoration check passed. Scoped ESLint reported 29 warnings and zero errors. A TypeScript native-preview check passed using temporary path mappings with `baseUrl` removed. Standard full-project lint and typecheck, new SQL execution tests, physical devices, live two-account play and payment flows were not reverified in this pass.

## History and maintenance

| Main history | Changes to preserve |
| --- | --- |
| `77e991f` → `1d5270f` | Original reference and recovery of eleven customer screens, shared components, animation and 32-player reads |
| `f17afa9` · `b8ebdc5` · `ed30711` · `51ee49e` | Wantiss header, scrolling and menu clearance, Shield check, appearance and language |
| `d30b5f1` · `9b2f17c` · `050afbb` · `90381d2` | Independent illustrated hands, closed fists, native shakes, vertical motion and thumb corrections |
| `aa76713` → `ac4d063` → `e998781` | Texture edit reverted. Preserve the subsequent fine finger-spacing adjustment |
| `5e1ee13` · `e0c6445` · `f9cae5b` · `c38fd75` | Arena and replay, stake validation, popup and compact overlapping lobby |
| `b6bac36` · `ad62b0d` · `e912ca8` | Koridò backend, dragging and rotation, optional haptics fix |
| `43d7794` | Ricochet practice, server physics, hidden crystals and timed finish |

Work directly on **main** in [momojdy/tiss_tiss_beta](https://github.com/momojdy/tiss_tiss_beta). Inspect the current tree and existing customer route before editing. Use no development branches, force pushes or unrelated changes. Follow repository instructions and version-matched Expo documentation. Keep screens modular, preserve working assets and logic, and ask the owner about unresolved business decisions. Update this handoff and the root README with behavior, verification and limitations whenever Frenzies changes.
