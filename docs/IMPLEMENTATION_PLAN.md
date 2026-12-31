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

The current feature branch is `fix/review-findings-and-docs-refresh`. It contains review fixes, a draft v14 migration and a larger Quiz Show and Fib Finder question set, committed on the branch. It is not pushed, merged or deployed.

The code now has 20 playable titles and 6 Coming Soon titles:

- Board: Battleships, Dots and Boxes, Four in a Row, Ludo Blitz, Noughts and Crosses, Snakes and Ladders
- Card: Bluff / Cheat, Make 21, Snap!, yUno
- Party: Bomb Pass, Colour Clash, Fib Finder, Hot Potato Meteor, Pass the Poison, Quiz Show, Simon Says
- Puzzle: Memory Match
- Word: Category Crunch, Word Rush

The canonical player ranges and settings are in [src/games/registry.ts](../src/games/registry.ts), and the `playable`/`coming-soon` split there wins over older catalogue text.

The latest beta branch reference in the fact sheet is `8930628`, after PRs #25-#29. It contains the merged UX refresh and batch-3 games. PR #29 allows conventional branch prefixes into beta. `main`/live production promotion remains open.

The branch's v14 migration adds draws and solo results, profile-to-seat linking, personal history, publication, Hall of Fame rows and audit handling. It is a draft and is **not applied** to any hosted database. The matching client code is on this branch. The migration must be applied before the matching client is deployed, otherwise settled matches between those steps receive no history.

## Open work and next steps

These items need work or owner approval before they are treated as complete.

1. **Push and open the beta pull request.** Local checks pass (see the verification record). The push and the pull request each need the owner's approval.
2. **Migration workflow: updated on this branch.** [migrate-testdb.yml](../.github/workflows/migrate-testdb.yml) now expects only v14 and v15 (v15 lets a finished seat result be saved to one profile only), and testdb's v9-v13 history labels were corrected (see the [history check](TESTING_AND_DEPLOYMENT.md#beta-testdb-workflow)). The workflow has not been run; it takes effect once merged to `beta`.
3. **Owner review of v14.** Review the SQL, app compatibility, the profile-link flow, publication rules, result retention and forward-only rollback before any hosted change.
4. **Apply v14 to testdb only after approval.** Run the disposable testdb migration first, then deploy the matching client. Never deploy the client before v14.
5. **Test history end to end.** Use synthetic profiles and rooms to verify single-use profile links, forward-only linking, settlement, draws, solo games, opt-out, erasure and sign-out unlinking.
6. **Run live beta UAT.** The P13 checklist is required for phones, Wi-Fi/mobile data, TV/display, profile linking, history, Hall of Fame and host recovery. This branch has no hosted verification claim.
7. **Complete P14.** Add the Grievance Officer contact, verify provider DPAs/regions, decide governing law, obtain counsel review and record resolved findings before open public launch.
8. **Decide remaining product blockers.** Live multi-device UAT, `/profile` OAuth/OTP smoke testing, Grievance Officer email, real-device acceptance and `main`/live promotion remain owner-gated.

No hosted migration, push, deployment or merge is authorized by this document. Each commit, push, pull request, merge, migration and deployment requires separate explicit owner approval.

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

P09 remains a plan, not an implementation. It will require a host-only saved snapshot, version/recovery checks and explicit resume behavior. v14 does not provide host-checkpoint recovery; v6 host checkpoint SQL is not P09 implementation complete.

### P10-P12: profiles, history and publication

The P10-P12 screens and tables reached beta earlier, but a review on this branch found that nothing ever wrote a match result, so history and Hall of Fame stayed empty. This branch adds the missing parts in code and v14 SQL:

- P10: separate profile auth, `/profile`, alias/avatar preferences and profile sign-in.
- P11: forward-only seat/profile linking, personal history, opt-in, erasure and sign-out unlinking.
- P12: host publish choice, profile opt-in, settlement history, public Hall of Fame data and latest-100 display grouping.

The exact RPC names and table behavior are in `20270106000000_yayplay_v14_results_history.sql`. These additions are **built locally**, not deployed or hosted-verified.

### P13-P14: verification and legal readiness

P13 is open: it combines local automation with real-device, cross-network and hosted authorization checks. P14 is deferred until P13 and the final feature set are stable. The legal baseline exists, but formal launch approval is not.

### UI/UX v2

The 2026-12-29 UI/UX review approved the 3D Tactile Tabletop direction. It added semantic theme tokens, 3D card/table scenes, 49 avatars, category and availability filters, shared room/turn components, accessible dialogs and phone layouts. UI/UX v2 was merged and deployed in earlier beta batches; later branches can still contain fixes not present in older beta commits.

Still queued from that pass: studio-style art photos for the games that have none yet.

### Next 5 games

Noughts and Crosses, Four in a Row, Snakes and Ladders, Make 21 and Ludo Blitz were built through the shared `GameModule` adapter and TabletopFrame. The build added settlement support, rematches, turn timers and 2D fallbacks. Draft v9 migration support and later local QA fixes are the local/build history; live beta multi-device UAT was not complete when this branch was created.

### Batch 3 and UX refresh

The UX refresh and the batch-3 set added Category Crunch, Memory Match, Dots and Boxes, Snap!, Pass the Poison, Battleships and Bluff / Cheat. The branch also added Snakes and Ladders, Noughts and Crosses fixes and host UI work. The result is 20 playable and 6 Coming Soon titles in the current registry.

### Later batch fixes

This branch adds the following review fixes:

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

## This branch's v14 and review fixes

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

## Verification record

Newest records first.

| Date | Scope | Result |
| --- | --- | --- |
| 2026-12-31 | This branch: `npm test` | **Passed:** 41 test files, 228 tests |
| 2026-12-31 | This branch: `npm run build` | **Passed:** TypeScript and Vite production build; build warns about chunks larger than 500 kB |
| 2026-12-31 | This branch: `npm run test:migration-target` | **Passed:** 10/10 safeguard tests |
| 2026-12-31 | This branch: `npm run test:release-path` | **Passed:** 3/3 safeguard tests |
| 2026-12-31 | This branch: isolated Playwright `npm run test:e2e` | **Passed:** 53/53 tests in Chromium using placeholder/local settings |
| 2026-12-31 | This branch: v14 SQL against temporary local Postgres 17 with stubbed Supabase functions | Reported passed: 32/32 checks; **not hosted Supabase verification** |
| 2026-12-30 | beta 8930628 before this branch | Reported: 217 tests; build; migration-target 10/10; release-path 3/3; isolated E2E 53/53 |
| 2026-12-30 | Older beta 72d6cac | Reported: 36/36 test files, 189 tests; build; migration-target 10/10; release-path 3/3; E2E 53/53 |

A passing isolated browser test proves UI behavior in that test environment. It does not prove hosted multiplayer, profile OAuth/OTP, private Realtime, real devices or public deployment.

## Risks and known limits

- Some games stall if a required player stays disconnected: Pass the Poison, Bluff/Cheat and Ludo when timer-off is in use. The host can return to lobby.
- Word Rush and Category Crunch do not verify that an answer belongs to the chosen category.
- Battleships has no manual ship placement.
- Simon Says reveals the sequence in public state. That is required for shared presentation and may expose it to browser tooling.
- The daily cleanup-history job's first scheduled run on testdb has not been confirmed, and cleanup monitoring is still open.
- E2E and unit checks do not cover the hosted v14 migration, live OAuth/OTP, real mobile data or physical devices.
- Live beta multi-device UAT, profile smoke testing, Grievance Officer email, real-device acceptance and `main` promotion remain open.
- P09 same-host recovery is not implemented.
- The old public-results data can include fabricated rows and must not be assumed clean or retroactively verified.

## Verification and acceptance gates

A change is complete only after the owner approves the relevant scope and the correct evidence exists:

- code and unit checks for the local branch;
- migration review and temporary database checks for SQL;
- testdb application only after explicit approval;
- isolated browser plus real-device UAT for UI and transport;
- separate beta/live approval for deployment and production; and
- P14 legal review and owner acceptance before open public launch.
