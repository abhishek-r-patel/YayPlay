# YayPlay implementation plan

This document tells the implementation story: current state first, remaining work second, decisions and constraints next, then the build history and evidence.

Related sources of truth:

- Product journeys and requirements: [PRD.md](PRD.md)
- Technical trust boundaries and services: [ARCHITECTURE.md](ARCHITECTURE.md)
- Database authorization, privacy and operations: [REALTIME_AND_DB.md](REALTIME_AND_DB.md)
- Canonical game catalogue and rules: [GAME_DESIGNS.md](GAME_DESIGNS.md)
- UI and accessibility: [UI_UX_DESIGN.md](UI_UX_DESIGN.md)
- Test and release commands: [TESTING_AND_DEPLOYMENT.md](TESTING_AND_DEPLOYMENT.md)
- Real-device gate: [P13_RELEASE_CHECKLIST.md](P13_RELEASE_CHECKLIST.md)
- Legal/deployment notes: [P14_LEGAL_NOTES.md](P14_LEGAL_NOTES.md)

Status meanings: **planned** = approved scope not started; **in progress** = branch work active; **built locally** = code exists but not fully hosted-verified; **verified locally** = local automated or isolated checks pass; **on beta/testdb** = deployed or applied with a named hosted revision; **released** = on `main`/live; **accepted** = owner has signed off. Keep implementation, verification and deployment separate.

## Where we are now

[PR #30](https://github.com/abhishek-r-patel/YayPlay/pull/30) merged into `beta` as `7ccb106` on 2026-12-31. It brought review fixes, the v14 and v15 migrations and a larger Quiz Show and Fib Finder question set. Vercel reported the `beta-yayplay` deployment complete, and both migrations were then applied to testdb.

Sneak Peek, Bomb Defuse, Mini-Golf Showdown, Bumper Blobs, Doodle Dash and then Shape & Guess were built locally on one branch, `feature/new-games`. None is on `beta`, and their v16 to v21 migrations are not applied to testdb. The code now has 26 playable titles and no Coming Soon titles:

- Board: Battleships, Dots and Boxes, Four in a Row, Ludo Blitz, Noughts and Crosses, Snakes and Ladders
- Card: Bluff / Cheat, Make 21, Snap!, Sneak Peek, yUno
- Creative: Doodle Dash, Shape & Guess
- Party: Bomb Defuse, Bomb Pass, Bumper Blobs, Colour Clash, Fib Finder, Hot Potato Meteor, Mini-Golf Showdown, Pass the Poison, Quiz Show, Simon Says
- Puzzle: Memory Match
- Word: Category Crunch, Word Rush

The canonical player ranges and settings are in [src/games/registry.ts](../src/games/registry.ts), and the `playable`/`coming-soon` split there wins over older catalogue text.

`beta` also carries the earlier UX refresh and batch-3 games from PRs #25-#29. `main`/live production promotion remains open.

The v14 migration adds draws and solo results, profile-to-seat linking, personal history, publication, Hall of Fame rows and audit handling. v15 lets a finished seat result be saved to one profile only. Both are **applied to testdb**, not to any live project. The beta client deployed a few minutes before the migrations ran, so a match settled in that gap has no history.

## Open work and next steps

These items need work or owner approval before they are treated as complete.

1. **Test history end to end on beta.** Use synthetic profiles and rooms to verify single-use profile links, forward-only linking, settlement, draws, solo games, opt-out, erasure and sign-out unlinking.
2. **Release the six new games.** [migrate-testdb.yml](../.github/workflows/migrate-testdb.yml) now expects v16 to v21. Merge to `beta`, apply all six to testdb straight after (finished matches of these games cannot settle without them), then play them on real devices.
3. **Run live beta UAT.** The P13 checklist is required for phones, Wi-Fi/mobile data, TV/display, profile linking, history, Hall of Fame and host recovery.
4. **Complete P14.** Add the Grievance Officer contact, verify provider DPAs/regions, decide governing law, obtain counsel review and record resolved findings before open public launch.
5. **Decide remaining product blockers.** Live multi-device UAT, `/profile` OAuth/OTP smoke testing, the Grievance Officer email, real-device acceptance and `main`/live promotion remain owner-gated.

No hosted migration, push, deployment or merge is authorized by this document. Each commit, push, pull request, merge, migration and deployment requires separate explicit owner approval.

## Plan for the remaining games

Six games were planned with the owner on 2026-12-31 and all six are now built locally. Detailed rules live in the category guides. The decisions and order below are kept as a record.

### Owner decisions

| Topic | Decision |
| --- | --- |
| Order | Easiest first |
| Moving games | Aim then launch, no live joystick, to stay within free Realtime limits |
| Names | Original names and rules: the card memory game is **Sneak Peek**; 3D Pictionary becomes **Shape & Guess** |
| Team results | Add "team won / team lost" to history |
| Bomb Defuse | 2–8 players; a timer and three mistakes per bomb; several bombs and a team score |
| Sneak Peek | 2–8 players; 1 (default), 3 or 5 rounds, or play to 100 |
| Mini-Golf | 2–8 players; take turns; 18 holes, play 3, 6, 9 or 18 |
| Bumper Blobs | 2–8 players; knocked-out players become ghosts that nudge a living blob; 3, 5 or 7 rounds |
| Doodle Dash | Each player draws 1, 2 or 3 times; 60/80/100 seconds; artist gets the average of guessers' points |
| Shape & Guess | Shapes snap to a grid; size and colour choices; the full kit (7 shapes, 8×8×8, 3 sizes, 8 colours, 40 shapes) built in one go; 100 seconds by default; flat view without 3D |
| Words | 300 words shared by Doodle Dash and Shape & Guess |

### Build order

| Step | Game | New platform work it brings | Depends on |
| --- | --- | --- | --- |
| 1 | [Bomb Defuse](GAME_DESIGNS_PARTY.md#bomb-defuse) | **Built locally.** Added the team win/loss result: v17 migration, settlement, history screen | — |
| 2 | [Sneak Peek](GAME_DESIGNS_CARD.md#sneak-peek) | **Built locally**, ahead of step 1 | — |
| 3 | [Mini-Golf Showdown](GAME_DESIGNS_PARTY.md#mini-golf-showdown) | **Built locally.** Added a small physics module, the aim control and 18 courses | — |
| 4 | [Bumper Blobs](GAME_DESIGNS_PARTY.md#bumper-blobs) | **Built locally.** Added blob-to-blob bouncing; shares the aim controls and replay with Mini-Golf | Step 3 |
| 5 | [Doodle Dash](GAME_DESIGNS_CREATIVE.md#doodle-dash) | **Built locally.** Added stream actions for drawing, a 300-word list, guessing and scoring | — |
| 6 | [Shape & Guess](GAME_DESIGNS_CREATIVE.md#shape--guess) | **Built locally.** Added the 3D builder and viewer; moved the shared guessing rules to their own folder; renamed `3d-pictionary` | Step 5 |

### Standard steps for every new game

1. Write the rules as a `GameModule` in its own folder under `src/games/`, with unit tests.
2. Add a new migration that extends `yay_allow_game_key` with the game ID; settlement rejects unknown IDs. A renamed game uses its new ID.
3. Update the registry: status, name, players, duration and settings.
4. Build the shared-screen and phone views and the Rules popup, with reduced-motion and 2D fallbacks where 3D is used.
5. Give every waiting step a default action, so a disconnected player cannot stall the match.
6. Set `EXPECTED_PENDING_MIGRATION` in the testdb workflow, then run tests, build and browser tests.
7. Release one game at a time through `beta`, with the migration applied right after the merge.

### Rules for all of them

- The host browser decides movement, scoring and winners. For moving games it sends the path points, and other screens only replay them.
- Messages stay under 8 KiB and player actions under 2 per second. The free plan allows 100 messages a second and 2 million a month, counting one per listener.
- Existing card art in `public/game-art/` can be reused; renamed games need their files renamed or re-mapped.

### Still open

- Bomb Defuse was built with the proposed defaults, accepted by the owner on 2026-12-31. The build also added an 8-second get-ready pause and the two-tap button hold; see [the built rules](GAME_DESIGNS_PARTY.md#bomb-defuse).
- Mini-Golf was built with the proposed rules, accepted by the owner on 2026-12-31; see [the built rules](GAME_DESIGNS_PARTY.md#mini-golf-showdown). The slow turns for a disconnected player were fixed later; see [known gaps closed](#known-gaps-closed).
- Bumper Blobs was built with the proposed rules, accepted by the owner on 2026-12-31, and the owner chose the ghost nudge; see [the built rules](GAME_DESIGNS_PARTY.md#bumper-blobs). The limit on combined ghost pushes was added during the build; tune it after real play.
- Doodle Dash was built with the proposed rules, accepted by the owner on 2026-12-31; wrong guesses show on the TV (not in Kids mode) and near misses are told privately. The drawing has an ink limit so it fits one message; raise or lower it after real play. See [the built rules](GAME_DESIGNS_CREATIVE.md#doodle-dash).
- Shape & Guess was built with the owner's choices; see [the built rules](GAME_DESIGNS_CREATIVE.md#shape--guess). The builder has not been tried on a real small phone, where the artist has to scroll; shorten it if that gets in the way.
- Check that the new names are free to use (part of the P14 legal review).

## Goal and boundaries

YayPlay is a free-tier hobby party-game platform for any supported phone, tablet, laptop or TV. It does not use a custom application server. Vite, React, TypeScript, Tailwind CSS, Three.js and Supabase Realtime/Postgres are the shared runtime choices.

The host browser owns live game state. Players receive public state and only their authorized private hand. The TV/display role receives public state only. The host is trusted in the local product model and can inspect or change its own game state; the design does not claim protection from dishonest hosts, stolen sessions, collusion or screen sharing.

Keep these boundaries:

- Do not move a private hand or secret card state into a public topic or browser URL.
- Do not replace anonymous room sessions with profile sign-in; profiles are optional and separate.
- Do not enable paid plans, paid add-ons, billable overages or automatic upgrades.
- Do not claim perfect anti-cheat, guaranteed latency or guaranteed hosted authorization from local tests.
- Use free or no-charge tiers only. If cost, privacy or authorization cannot be established, stop and ask.
- Applied migrations are immutable. Change SQL only with a new forward migration.
- Keep testdb synthetic. Never use `yayplay-testdb` for production data.

The canonical technical and product boundaries live in [ARCHITECTURE.md](ARCHITECTURE.md), [PRD.md](PRD.md) and [REALTIME_AND_DB.md](REALTIME_AND_DB.md). This plan keeps build scope and status; it does not duplicate their architecture or detailed rules.

## Locked owner decisions

The decisions below are owner-locked. The first list records the durable platform choices; later changes are marked superseded only when code or a later decision replaces them.

### P01-P08 platform decisions

- The app is free-tier and hobby-only. No paid tier or ads are an approved current launch model.
- Supabase Realtime and Postgres replace the original no-database approach. The host remains authoritative for live play.
- A phone, tablet, laptop or TV may host. A host may participate from a player seat while a separate read-only display is optional.
- Guest room access remains available; profile sign-in is optional and must not replace anonymous rooms.
- Profile, room and sign-in sessions stay separate. Sign-in does not move or recreate a room seat.
- Device type is not a role. Authorization comes from authenticated membership and server-managed room roles.
- yUno uses the 108-card rules and private Wild Draw Four challenge behavior recorded in [GAME_DESIGNS_CARD.md](GAME_DESIGNS_CARD.md).
- yUno challenge and recovery behavior, including the owner-selected successful-challenge turn transition, is implemented and not reopened unless a later owner decision says so.
- The UI direction is **3D Tactile Tabletop Realism**: Walnut Dark and Sunlit Light, 49 flat tintable SVG avatars, tactile cards and Three.js scenes with a 2D fallback.
- The shared catalogue, shared settings, generic game adapter and shared TabletopFrame/TurnStrip/Confetti components are approved for implemented games.
- The 49 owner-supplied avatar set stays validated against migration and runtime IDs.
- The original “Arcade at Night” and premium yUno card concept remain visual baselines. “3D Tactile Tabletop Realism” supersedes the earlier card concept as the current UI direction.
- The earlier no-database constraint is superseded by the owner-approved Supabase architecture.
- The earlier Hall of Fame placeholder is superseded by a database-backed leaderboard; v14 is what first fills it with results.
- The earlier phone-side Three.js exclusion is superseded; approved player-hand 3D is optional and must retain a 2D fallback.
- P09 same-host recovery remains planned. It is not completed by v14.

### P10-P14 owner decisions

- **P10 profiles:** Google and emailed codes are allowed for optional profile sign-in, but provider setup and sender readiness must be approved and tested. Profile sessions stay isolated from anonymous room sessions.
- **P11 personal history:** each personal match result belongs only to a confirmed profile and its linked forward-only seat. Deleting one result hides it, blocks re-import from the same room and removes the linked Hall of Fame row together. Deleting the profile removes personal and published data, and a settlement running at the same time cannot add it back.
- **P11.7 audit history:** keep only the minimal aggregate audit fields (room created/ended timestamps, game ID, player count and winner type `profile`, `guest`, or `none`) and purge after 90 days. Retain no names, hands or IP addresses. This remains locked and v14 implements the 90-day cleanup.
- **P12 publication:** the host controls match publication. The database defaults publication to false; the host checkbox is checked by default in the host client. Host choice is sent with the match and remains separate from profile leaderboard opt-in.
- **P12 public rows:** publish only linked players who opt in, to matches with at least two players and no walkover; guest-only, solo and disqualified results do not enter Hall of Fame.
- **P12 superseded planning:** the older statement that publication “by default” could be left to the room is replaced by the v14 split: DB-safe false default plus a checked host-page default.
- **P12 withdrawal:** opting out removes already-published rows for that player. Profile erasure removes personal and public data and locks against concurrent settlement.
- **P13 real-device acceptance:** maintain P13's reusable checklist and run it before open public launch; local Playwright and unit checks do not replace physical devices or hosted authorization.
- **P14 launch scope:** free hobby-only service, optional Buy Me a Coffee link, 18+ or verifiable parental consent for profiles, explicit consent and one-click withdrawal/erasure, English/Hindi `/privacy`, and Grievance Officer Abhishek Patel (dedicated email to be added before open public launch). Guests play without persistent personal data. Formal counsel review is still required.
- **P14 superseded planning:** an audit proposal may not collect names or hand content; P11.7 remains the only approved aggregate audit scope.

## How it was built, stage by stage

### P01-P08: shared platform and yUno

P01 established local and hosted yUno verification. P01A later added official-rule rounds, private challenge reveals, seat recovery and the in-app guide. P02-P04 built the arcade launcher, game library, host/join/lobby and the shared routes. P05-P07 completed settings, host-as-player, and the live/display roles. P08 added guest preferences and room standings.

P01A and P02-P08 were deployed through beta/testdb verification at earlier stages. Hosted one-round yUno success and a first hosted round are recorded, but full-match and broad real-device coverage were never treated as complete.

### P09: same-host recovery

P09 first covered yUno only, using the v6 saved-copy functions. It now covers every game; see [known gaps closed](#known-gaps-closed). Hosted and real-device checks are still open.

### P10-P12: profiles, history and publication

The P10-P12 screens and tables reached beta earlier, but a later review found that nothing ever wrote a match result, so history and Hall of Fame stayed empty. PR #30 added the missing parts in code and v14 SQL:

- P10: separate profile auth, `/profile`, alias/avatar preferences and profile sign-in.
- P11: forward-only seat/profile linking, personal history, opt-in, erasure and sign-out unlinking.
- P12: host publish choice, profile opt-in, settlement history, public Hall of Fame data and latest-100 display grouping.

The exact RPC names and table behavior are in `20270106000000_yayplay_v14_results_history.sql`. These additions are **on beta/testdb** (`7ccb106`), but the history flow has not been tried there yet.

### P13-P14: verification and legal readiness

P13 is open: it combines local automation with real-device, cross-network and hosted authorization checks. P14 is deferred until P13 and the final feature set are stable. The legal baseline exists, but formal launch approval is not.

### UI/UX v2

The 2026-12-29 UI/UX review approved the 3D Tactile Tabletop direction. It added semantic theme tokens, 3D card/table scenes, 49 avatars, category and availability filters, shared room/turn components, accessible dialogs and phone layouts. UI/UX v2 was merged and deployed in earlier beta batches; later branches can still contain fixes not present in older beta commits.

Still queued from that pass: studio-style art photos for the games that have none yet.

### Next 5 games

Noughts and Crosses, Four in a Row, Snakes and Ladders, Make 21 and Ludo Blitz were built through the shared `GameModule` adapter and TabletopFrame. The build added settlement support, rematches, turn timers and 2D fallbacks. Draft v9 migration support and later local QA fixes are the local/build history; live beta multi-device UAT was not complete when they were built.

### Batch 3 and UX refresh

The UX refresh and the batch-3 set added Category Crunch, Memory Match, Dots and Boxes, Snap!, Pass the Poison, Battleships and Bluff / Cheat. The branch also added Snakes and Ladders, Noughts and Crosses fixes and host UI work. The result at that point was 20 playable and 6 Coming Soon titles.

### Later batch fixes

PR #30 added the following review fixes:

- Players disconnected in the lobby do not block start; lobby start uses connected eligible players.
- Start-button minimum players follow game registry rules. Memory Match can start with solo play.
- Memory Match cards have screen-reader labels and solo finish reports pairs found.
- Fib Finder choice IDs do not reveal the real answer.
- Word Rush waits for all connected finishes or the timer; “I'm done” does not end it alone.
- Make 21 skips a player with no chips.
- Pass the Poison ranks later-eliminated players higher.
- yUno quick-game winner ranks alone first; disconnected draw-choice players auto-keep the card after 60 seconds.
- Hall of Fame ties share rank and display-pairing failures show an error rather than hang.
- Host-player private URLs require `#k=`. Without the host secret key, the page says to open it from the host page.
- Non-yUno settlement failures show a pending notice with Retry.

### Question content expansion

At the owner's request, Quiz Show grew from 36 to 300 questions (100 per pack) and Fib Finder from 20 to 100 prompts. The content stays bundled in the app. Tests check counts, repeated questions and four distinct quiz options; they cannot check that an answer is true, and the facts have not been checked against sources. Current counts are in [GAME_DESIGNS_PARTY.md](GAME_DESIGNS_PARTY.md).

## Saved results (v14, v15) and review fixes

### Profile linking and history

A signed-in profile receives a link only after a player or host seat requests a single-use token. The token is valid five minutes. Linking applies forward only; it does not retroactively claim earlier matches.

On settlement:

- linked, non-disqualified seats write personal history;
- draws and solo matches are saved without a winner;
- disqualified seats and walkovers do not publish; and
- Hall of Fame publication requires host publish, player opt-in and at least two players.

Host publish defaults to off in the database. The client sends the host checkbox choice and checks it by default on the host page. History write errors warn only and do not block match settlement.

### Privacy and revocation

Opting out removes already-published public rows. Profile erasure locks the profile before deleting personal/public data so concurrent settlement cannot re-add rows. Sign-out unlinks all room memberships and fails visibly if unlinking fails. Audit rows purge after 90 days.

Before v14, no new match history was written and the old `yay_record_match_result` allowed signed-in users to submit fake wins. v14 revokes that broad path and adds host-only/settlement-controlled server writes.

### Trust limits

- The host browser decides winners. It remains a trusted-host model, not independent anti-cheat.
- Public-result rows written before v14 may contain fabricated hosted wins and are not deleted by v14.
- Hall of Fame reads the latest 100 public rows and groups display values by alias, colour and avatar.
- Existing historical rows cannot be repaired or retroactively claimed by this migration.

## Known gaps closed

Once all 26 games were built, the owner chose to fix the known gaps before release (2026-12-31). No migration or new dependency was needed.

| Gap | Owner's choice | What was built |
| --- | --- | --- |
| Games could stall on a disconnected player (more games than the three first listed) | Safe move after 60 seconds, plus a host **Skip** button | [Away-player rule](GAME_DESIGNS.md#shared-rules-for-the-built-games) for every turn-based game |
| A host refresh lost every game except yUno | Resume all games like yUno | [Saved copy and resume](REALTIME_AND_DB.md#host-save-and-restore) |
| Battleships placed ships for you | Players place ships, with **Place randomly** and a 60-second limit | [Placing stage](GAME_DESIGNS_BOARD.md#battleships) |
| Word games accepted any made-up word | Built-in lists, unlisted words go to the host, 60 seconds | [Answer checking](GAME_DESIGNS_WORD.md#how-answers-are-checked) |
| Small items | Fix | Empty "Coming soon (0)" filter hidden; Simon Says pattern removed from phone data while players repeat it |

A fix found on the way: a resumed yUno match could not record its result for the right players.

## Verification record

Newest records first.

| Date | Scope | Result |
| --- | --- | --- |
| 2026-12-31 | testdb: v14 and v15 applied through `Migrate beta testdb` ([run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/52961119968)) | **Passed:** both versions recorded and the v15 column present; history flow not yet exercised |
| 2026-12-31 | PR #30 head 5c98d47: CI, CodeQL, Greptile Review and Security | **Passed** |
| 2026-12-31 | PR #30 work: `npm test` | **Passed:** 41 test files, 228 tests |
| 2026-12-31 | PR #30 work: `npm run build` | **Passed:** TypeScript and Vite production build; build warns about chunks larger than 500 kB |
| 2026-12-31 | PR #30 work: `npm run test:migration-target` | **Passed:** 10/10 safeguard tests |
| 2026-12-31 | PR #30 work: `npm run test:release-path` | **Passed:** 3/3 safeguard tests |
| 2026-12-31 | PR #30 work: isolated Playwright `npm run test:e2e` | **Passed:** 53/53 tests in Chromium using placeholder/local settings |
| 2026-12-31 | PR #30 work: v14 and v15 SQL against temporary local Postgres 17 with stubbed Supabase functions | Passed; **not hosted Supabase verification** |
| 2026-12-30 | beta 8930628 before PR #30 | Reported: 217 tests; build; migration-target 10/10; release-path 3/3; isolated E2E 53/53 |
| 2026-12-30 | Older beta 72d6cac | Reported: 36/36 test files, 189 tests; build; migration-target 10/10; release-path 3/3; E2E 53/53 |

A passing isolated browser test proves UI behavior in that test environment. It does not prove hosted multiplayer, profile OAuth/OTP, private Realtime, real devices or public deployment.

## Risks and known limits

- A match cannot be resumed after the host tab is closed, and resume has not been tried on hosted testdb.
- The word lists are not complete; the host decides unlisted answers, including their own if they also play.
- Simon Says sends the sequence during playback for the shared screen, so browser tooling can still record it then.
- The daily cleanup-history job's first scheduled run on testdb has not been confirmed, and cleanup monitoring is still open.
- E2E and unit checks do not cover saved history on hosted testdb, live OAuth/OTP, real mobile data or physical devices.
- Live beta multi-device UAT, profile smoke testing, Grievance Officer email, real-device acceptance and `main` promotion remain open.

- The old public-results data can include fabricated rows and must not be assumed clean or retroactively verified.

## Verification and acceptance gates

A change is complete only after the owner approves the relevant scope and the correct evidence exists:

- code and unit checks for the local branch;
- migration review and temporary database checks for SQL;
- testdb application only after explicit approval;
- isolated browser plus real-device UAT for UI and transport;
- separate beta/live approval for deployment and production; and
- P14 legal review and owner acceptance before open public launch.
