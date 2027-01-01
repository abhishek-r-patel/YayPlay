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

Sneak Peek, Bomb Defuse, Mini-Golf Showdown, Bumper Blobs, Doodle Dash and then Shape & Guess were built locally on one branch, `feature/new-games`, followed by the family-night UI/UX fixes, longer room and seat retention and return without a code. [PR #32](https://github.com/abhishek-r-patel/YayPlay/pull/32) merged it into `beta` as `16ecb39` on 2027-01-01, and v16 to v23 plus a team-wins follow-up were then applied to testdb. [PR #38](https://github.com/abhishek-r-patel/YayPlay/pull/38) later added Tambola and City Maharaja; v26/v27 are applied to testdb. The code now has 28 playable titles and no Coming Soon titles:

- Board: Battleships, City Maharaja, Dots and Boxes, Four in a Row, Ludo Blitz, Noughts and Crosses, Snakes and Ladders
- Card: Bluff / Cheat, Make 21, Snap!, Sneak Peek, yUno
- Creative: Doodle Dash, Shape & Guess
- Party: Bomb Defuse, Bomb Pass, Bumper Blobs, Colour Clash, Fib Finder, Hot Potato Meteor, Mini-Golf Showdown, Pass the Poison, Quiz Show, Simon Says, Tambola
- Puzzle: Memory Match
- Word: Category Crunch, Word Rush

The canonical player ranges and settings are in [src/games/registry.ts](../src/games/registry.ts), and the `playable`/`coming-soon` split there wins over older catalogue text.

`beta` also carries the earlier UX refresh and batch-3 games from PRs #25-#29. `main`/live production promotion remains open.

[PR #33](https://github.com/abhishek-r-patel/YayPlay/pull/33) updated the release records and hosted game test. Its merge `cbeb0df` is deployed to beta. The yUno hosted round passed twice with a phone reload. Hosted seat transfer and profile history were not covered then; both were checked after v24/v25 (below).

The v14 migration adds draws and solo results, profile-to-seat linking, personal history, publication, Hall of Fame rows and audit handling. v15 lets a finished seat result be saved to one profile only. Both are **applied to testdb**, not to any live project. The beta client deployed a few minutes before the migrations ran, so a match settled in that gap has no history.

## Open work and next steps

These items need work or owner approval before they are treated as complete.

1. **Try profile sign-in and history screens on beta.** Hosted SQL now verifies synthetic linking, settlement, draws/solo, opt-out, erasure and unlinking. Google/email sign-in and the signed-in screens still need a disposable profile and owner acceptance.
2. **Play the six new games on real devices.** They are on `beta` with their migrations applied to testdb; only automated checks have run.
3. **Run live beta UAT.** The P13 checklist is required for phones, Wi-Fi/mobile data, TV/display, profile linking, history, Hall of Fame and host recovery.
4. **Complete P14.** Add the Grievance Officer contact, verify provider DPAs/regions, decide governing law, obtain counsel review and record resolved findings before open public launch.
5. **Decide remaining product blockers.** Live multi-device UAT, `/profile` OAuth/OTP smoke testing, the Grievance Officer email, real-device acceptance and `main`/live promotion remain owner-gated.
6. **Check the family-night UI/UX fixes on real devices.** See [Family-night UI/UX fixes](#family-night-uiux-fixes). All 28 are built, tested and on `beta`. They still need the owner's review and a check on the owner's real TVs and phones.
7. **Accept Tambola and City Maharaja on real family devices.** Both are on beta with v26/v27 applied. The owner balance review, real TV/phone play and signed-off acceptance remain open; see [Next two games](#next-two-games-tambola-and-city-maharaja).
8. **Build the next 14 games.** The rules are approved; building has not started. See [Next 14 games](#next-14-games).

**Completed on beta/testdb:** [Get back in without a code](#get-back-in-without-a-code), v24 place-code retirement and v25 profile permissions. PR #36 behavior revision `3d396ce` is deployed. The [successful migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53185758663) verified both ledger entries and rolled back profile/history fixtures; both post-retirement hosted browser tests passed.

No hosted migration, push, deployment or merge is authorized by this document. Each commit, push, pull request, merge, migration and deployment requires separate explicit owner approval.

## Family-night UI/UX fixes

**Status: all 28 items built and on `beta` (2027-01-01). Nothing has been tried on a real TV or phone.** The "Problem" column keeps what the audit found; "Done locally" in it marks how each item was first finished, before it reached `beta`. Test results are in the [verification record](TESTING_AND_DEPLOYMENT.md#verification-record).

The goal is a game night that children, adults and older people can follow on an Android TV, Google TV, Fire TV or Hisense VIDAA screen, with Android phones and iPhones as controllers.

The findings come from an audit on 2026-12-31. The real host, TV and phone pages ran together in Chromium against a simulated server. All 26 games were started and tapped through twice, once with 3D on and once with 3D off. No physical TV or phone was used.

### Batch 1: repairs

| ID | Problem | Fix | Done when |
| --- | --- | --- | --- |
| UX-01 | **Built; on beta.** Simon Says crashed the TV and phones to a blank page. Commit `aa168cf` had dropped `submittedIds` from `publicSnapshot` in [logic.ts](../src/games/simon-says/logic.ts), but both views still read it | `submittedIds` is sent again; the pattern stays hidden while players repeat it | A test renders both views from the real public snapshot at every stage |
| UX-02 | **Done locally.** Memory Match shows one card per row, about 7 phone screens for 16 cards. `.mm-grid` in [index.css](../src/platform/index.css) has no columns. Also on `beta` | Use 4 columns, or 3 for 12 cards if that reads better | All cards fit a 360×740 phone without scrolling |
| UX-03 | **Done locally.** Four in a Row hides its top rows on the TV in 3D | Move the camera in [HostView.tsx](../src/games/four-in-a-row/HostView.tsx) to fit the whole rack | All 6 rows and a falling disc are visible |
| UX-04 | **Done locally.** **Four in a Row cannot be played without 3D.** The 2D board shrinks to a small blue square because `.c4-fallback-board` has no width | Give it a full width; `.simon-fallback-grid` had the same fault and is already fixed | The 7×6 board is large and readable with 3D off |
| UX-05 | **Done locally.** If a TV drops 3D mid-game, the board goes blank and stays blank. Only yUno recovers; [TabletopFrame.tsx](../src/platform/components/three/TabletopFrame.tsx) does not listen for `webglcontextlost` | Listen for it and switch to 2D, as yUno's `TableScene` does | Forcing the loss in a browser test shows the 2D board |
| UX-06 | **Done locally.** With 3D off, Bomb Pass and Hot Potato Meteor show the holder or heat in cream text on a cream card (`.cc-fallback-word`) | Set a dark text colour | The text passes 4.5:1 contrast in both themes |
| UX-07 | **Done locally.** Buttons such as Stand, I'm done and the Ludo tokens look like plain text. `btn-secondary` has no style. Affects Bomb Pass, Fib Finder, Hot Potato Meteor, Ludo Blitz, Make 21, Simon Says and Word Rush. Also on `beta` | Style it like the shared secondary button | Every action looks tappable and is at least 44px high |
| UX-08 | **Done locally.** "Connected" covers player names in the host lobby ("Gr…") | Fix the row layout in [PlayerList.tsx](../src/platform/components/lobby/PlayerList.tsx); show a status dot, with words only when disconnected | A 24-character name is readable at 1280×720 |
| UX-09 | **Done locally.** "YOUR TURN!" shows for one player while everyone places ships in Battleships, even after locking in | Exclude the placing stage from the turn banner on phones and TV | No turn banner until the battle starts |
| UX-10 | **Done locally.** White text on the yellow quiz answer has 2.2:1 contrast; the red answer has 4.4:1 | Use dark text on yellow and a slightly darker red | All answers pass 4.5:1 |
| UX-28 | **Done locally.** Simon Says started its first pattern before a slow TV had loaded the board, so 2 seconds of delay hid 2 of the 3 pads. Its boards also ran off short screens | A 5-second get-ready countdown before the first pattern; the 3D and 2D boards shrink on short screens | All 3 pads show with the board 4 seconds late; all four pads fit at 960×540, 1280×720 and 1920×1080, in 3D and 2D |

### Batch 2: TV layout and 2D for every TV

| ID | Problem | Fix | Done when |
| --- | --- | --- | --- |
| UX-11 | **Done locally.** At 1920×1080, 89–98% of the text is under 24px, in a narrow centre column | Add a TV layout that scales with the screen and uses its full width, keeping a safe margin at each edge. Built with 2.5%, so that the boards stay large | Game text is at least 28px at 1080p and 14px at 960×540 |
| UX-12 | **Done locally.** At 960×540 every game scrolls and many boards are mostly hidden | Fit each live game to one screen: a slim header, the board first, scores beside it | No live game scrolls at 960×540, 1280×720 or 1920×1080, in 3D or 2D |
| UX-13 | **Done locally.** Ten games show an empty 3D table: Battleships, Bluff / Cheat, Category Crunch, Dots and Boxes, Fib Finder, Memory Match, Pass the Poison, Snap!, Sneak Peek and Word Rush | Remove it and give the space to the real content | No empty table; those games no longer load 3D |
| UX-14 | **Done locally.** A TV with slow 3D stays in 3D. Only Snakes and Ladders has a 2D switch, and it is not remembered | Add one shared 3D/2D choice for every 3D game, saved on that device, and switch to 2D when drawing stays slow | The choice survives a reload; a slow device changes to 2D by itself |
| UX-15 | **Done locally.** Ludo Blitz has no 2D board, only text such as "T1: Yard · T2: 3" | Draw a flat 2D Ludo board with tokens, safe stars and home columns | The game can be followed from the TV with 3D off |
| UX-16 | **Done locally.** Shape & Guess is 1048px wide on a 960px screen, and yUno's phone screen runs past the right edge with longer names | Fix both overflows | No sideways scrolling at 960px or 360px wide |
| UX-17 | **Done locally.** Older TV browsers may not run the build, which targets about Chrome 111. Some older VIDAA firmware is reported to use Chrome 77 | Test the owner's TVs first. Then choose: support older browsers, or show a clear "use a different device" message | Every owner TV either works or shows the message, never a blank page |

Audit results with 3D off, before these fixes: Noughts and Crosses, Snakes and Ladders, Colour Clash, yUno and Shape & Guess have working 2D views. Make 21 and Quiz Show lose only decoration. Bomb Defuse, Mini-Golf, Bumper Blobs and Doodle Dash never use 3D. Simon Says has a working 2D view since UX-28.

### Batch 3: clear and fun

| ID | Problem | Fix | Done when |
| --- | --- | --- | --- |
| UX-18 | **Done locally.** 25 games are silent although the button says "Sound on". Vibration is never used | Play the existing sounds for turn, action, right, wrong and win in the shared game screens; add vibration on phones that allow it | Every game has turn and win sounds; mute stops all of it |
| UX-19 | **Done locally.** Countdowns are hidden in Quiz Show, Colour Clash, Word Rush, Category Crunch, Memory Match and Simon Says, in the bluff-call window, and when an optional turn timer is on | Show one shared countdown on the TV and phones. Keep the Bomb Pass and Meteor fuses secret | No visible stage ends without a countdown |
| UX-20 | **Done locally.** Phones do not say whether a quiz answer was right, and most winners see no clear "You won!" | Show a large right/wrong result with points, then a shared finish screen with places | Each player can tell their own result from their phone alone |
| UX-21 | **Done locally.** Any player can tap "Next round" and rush the others. Colour Clash, Fib Finder, Make 21, Quiz Show, Simon Says and Word Rush also wait forever for that tap | Needs the owner decision below | Rounds move on without a tap and nobody can skip a result early |
| UX-22 | **Done locally.** Only yUno has another-round controls; the other 25 games offer only "Back to lobby" | Add **Play again** with the same players and settings, beside **Choose another game** | One press starts a rematch and room wins carry on |

### Batch 4: easy for everyone

| ID | Problem | Fix | Done when |
| --- | --- | --- | --- |
| UX-23 | **Done locally.** In 25 games the phone has only Sync: no Menu, Leave or Rules | Give every game yUno's phone menu and a Rules button | A player can read the rules and leave during any game |
| UX-24 | **Done locally.** Choosing a game by remote took 59 focus steps to reach Quiz Show and 56 back to Start | Smaller cards, arrow-key movement, and Start beside the chosen game | Any game can be started in 15 presses or fewer after filtering |
| UX-25 | **Done locally.** Technical words: Show dashboard, Sync, Recover seat, Private seat recovery code, Spectator, Host only | Use everyday words, such as "Use this as the TV screen", "Refresh", "Get my place back" and "Just watch" | The owner approved the word list on 2027-01-01 |
| UX-26 | **Done locally.** The phone home page highlights "Show dashboard" | Highlight "Join a game" on phones and the TV choice on large screens | Checked at phone and TV sizes |
| UX-27 | **Done locally.** The TV connection page puts typing a code first and the QR option below the screen edge | Show the pairing QR first, with typing as the second choice | The QR is visible without scrolling at 960×540 |

### Added to this work

- **No scrolling and no wasted space on phones as well as the TV.** Every live game fits one screen at 360×640, 390×844 and 844×390. This came from a separate owner request.
- **Privacy page.** The English and Hindi text now says that a saved match, including card hands, is kept so a room can recover, and when it is deleted.

### Owner decisions (2027-01-01)

| Decision | Answer |
| --- | --- |
| Who controls "Next round"? | It moves on after 8 seconds; only the host can skip |
| Which view should a TV start with? | 3D, changing to 2D by itself when slow, with a button remembered on that device |
| Everyday words (UX-25) | Approved |
| TVs too old to run the app (UX-17) | Show a clear message instead of supporting old browsers |
| Commits | None until the owner asks |

### Still to check or decide

- Open the app on the owner's Hisense TV, Fire TV, Android or Google TV, iPhone and Android phone. Stand-ins used so far: Safari's engine for the iPhone, and a browser slowed down 20 times for a weak TV, which changed to 2D by itself after 12 to 19 seconds. A really old browser could not be downloaded here, so its message has only been tested by making the browser check fail. See the [P13 checklist](P13_RELEASE_CHECKLIST.md).
- v22 is applied to testdb. Check the longer room lifetime and kept seats on physical phones and TVs; the migration alone does not prove their reconnect behavior.

### Follow-up (2027-01-01)

- **How to play beside the game list.** The owner asked for the rules to be visible on the host page, not behind a button.
- **Words to check.** The list now turns pages instead of scrolling, including on a phone.
- **New preview.** [uiux-v3](proposals/uiux-v3/index.html) shows every game on TV and phone, in 3D and 2D, using pictures of the real app. It replaces [multigame-v1](proposals/multigame-v1/index.html) as the reference; the older previews are kept as history.
- **Found and fixed on the way.** The room page opened scrolled down after Create room or Join room, room details poked out of their box on a 960-wide TV, the writing on the 3D Make 21 table was sideways, the two drawing games ended on an empty board, and a TV needing seconds per picture never changed to 2D. The pretend dice in the layout test never let a Ludo token out, so busy and finished Ludo boards are now tested too.

## Get back in without a code

**Status: built, deployed and verified on beta/testdb, with v24 retirement and v25 profile permissions applied.** Steps B and C are on unless `VITE_CODELESS_RETURN_ENABLED=false`; that legacy build is no longer compatible with testdb. The owner confirmed old tabs closed or refreshed before retirement and approved the subsequent profile permission correction. Main/live is not approved.

**Latest verification (2027-01-02):** 376 unit/component tests, production build and TypeScript (existing >500 kB chunk warning), 10 migration-target and 3 release-path checks, and 134 isolated Chromium browser tests. Two isolated PostgreSQL tests exercise real v1-v25 SQL, permissions, limits, competing approvals, old-owner returns, guarded CLI application and profile/history rollback, without assumed default grants; their Auth/Realtime/cron scaffolding is synthetic. Earlier WebKit verification covered 19 return cases. The successful hosted migration verified v24/v25 ledger entries, retired calls/verifiers, profile upsert/privacy, result-write denial, linking, normal/draw/solo/DQ/walkover outcomes, retries, opt-out, deletion and erasure; all synthetic data rolled back. Both post-retirement hosted browser tests passed (9.4 minutes): a complete yUno round, saved-hand/same-browser return, checkpoint-confirmed host recovery, approved different-browser return and old-identity rejection. The round recovered one stale action without weakening game protections. Beta deployment and CodeQL passed for behavior revision `3d396ce`. Google/email sign-in and real Android/iPhone/TV acceptance remain open.

**Problem before step A.** Rooms and seats now last ([v22](#rooms-and-seats-no-longer-time-out)), but the phone's sign-in lived only in its browser tab. Closing the tab lost the seat unless the player saved the eight-character place code, and people forgot it. Closing the host tab lost access to the match. Step A addresses same-device reopening; the full build adds different-device return.

**Goal.** Nobody has to remember anything:

| Situation | What happens |
| --- | --- |
| Same phone, tab closed | The phone remembers. Opening the room link puts the player back in their seat |
| Different phone, or browser data cleared | The player taps **I was already playing** and picks their name. The host taps **Let them back in** |
| Host closed the tab on the same device | `/host` offers **Go back to room** and restores the running match |

The place code is removed once the first two work.

### Step A: remember the seat on this device

No database change. It can be released by itself.

**On beta/testdb:** SEAT-01 to SEAT-06. Role-separated sign-ins, seats and host/TV hints survive tab closure. Matching player room links return automatically; home and `/join` offer a choice. A new host tab asks before restoring, while a refresh returns automatically. Web Locks prevents duplicate role tabs; BroadcastChannel supplies takeover and fallback. Forgetting, removal, closure and 24-hour inactivity clear the relevant credentials, without freeing the old seat on **Not you?**. Both privacy languages and the host warning match this behavior.

**Alternatives considered:** reuse the existing join/checkpoint restore with browser storage and locks, rather than a new service or migration. Locks cover the whole role, a stricter boundary than one room, because the browser remembers only one player seat. Host, player and TV roles can each have a tab. Private hands are not saved in player browser storage.

**Verification:** `npm test` passed 359 tests; `npm run build` passed with the existing >500 kB chunk warning; the full isolated Chromium suite passed 128 tests; `npx playwright test seatReturn --browser=webkit` passed all 13 return cases. These cover blocked/quota-limited storage, one-time migration, role separation, exact 24-hour expiry, tab takeover, host refresh/reopening, TV reopening, **Not you?**, leave, room closure/removal, and returning with yUno and Bluff / Cheat private hands. Earlier startup races and outdated test mocks were fixed, not bypassed. No hosted or real-device checks ran during step A; later hosted checks are recorded above, and real devices are still open. The hosted room-retention prerequisite remains v22; step A adds no migration.

| ID | Work | Done when |
| --- | --- | --- |
| SEAT-01 | In [supabase.ts](../src/platform/lib/supabase.ts), keep the anonymous sign-in in `localStorage` under a separate key for each role: host, player and display. Separate keys matter because one laptop often hosts in one tab and shows the TV page in another, and the database refuses a host who is also a player or display. Fall back to `sessionStorage`, then memory, when storage is blocked. Move an existing tab's sign-in across once, so an update does not drop anyone mid-game | Host, TV and player tabs work together in one browser; a blocked-storage browser can still play |
| SEAT-02 | Keep the saved seat ([clientRoom.ts](../src/platform/lib/clientRoom.ts)) in `localStorage` with the time it was last used. Opening `/join/CODE` for that room returns to the seat by itself. Opening `/join` or the home page offers **Back to room ABC234 as Mia**, with **Not you?** beside it | Close the tab, scan the QR again, and the same seat, cards and score are back |
| SEAT-03 | Keep the host's room hint ([hostCheckpoint.ts](../src/platform/lib/hostCheckpoint.ts)) in `localStorage`. A refresh still returns by itself. A new tab asks: **Go back to room** or **End it and start a new one**, so an old room never opens as a surprise. Reuse the existing restore | Close the host tab mid-game, reopen `/host`, and the match continues with the same players |
| SEAT-04 | Allow one active tab per role and room, using the Web Locks API. A second tab says **Already open in another tab** and offers **Use this tab instead**, which stops the first. Two host tabs would otherwise both run the game, and two player tabs would share one seat. Without Web Locks, use `BroadcastChannel` | Two host tabs never run one room; the chosen tab wins |
| SEAT-05 | Forget the sign-in and seat when the player leaves, taps **Not you?**, is removed, the room is closed, or 24 hours have passed. **Not you?** keeps the old seat in the room and starts a new sign-in | The next person on a shared tablet does not become the last player |
| SEAT-06 | Update the text that says closing the host tab ends the match, and the English and Hindi privacy page: the temporary sign-in and seat stay on the device until the player leaves, the room closes or 24 hours pass | Both languages match what the code does |

### Step B: "I was already playing"

Uses the applied testdb migration `20270115000000_yayplay_v23_seat_claims.sql`. v22 is unchanged by this phase.

**On beta/testdb: SEAT-07 to SEAT-12.** [v23](../supabase/migrations/20270115000000_yayplay_v23_seat_claims.sql), [seatClaims.ts](../src/platform/lib/seatClaims.ts), [SeatReturn.tsx](../src/platform/components/lobby/SeatReturn.tsx) and [SeatRequests.tsx](../src/platform/components/lobby/SeatRequests.tsx) implement the server checks, player screens and host prompts. The join, host and host-player pages and their private bridge reuse existing sessions and game rebinding. Existing browser mocks were updated for the shared join parser; the legacy suite still passes.

**Alternatives considered:** server-authorized transfer instead of trusting a name; existing RPC polling and the private host-player bridge instead of another Realtime channel. Waiting players count as saved player seats, not voluntary watchers. All joins and approvals take the same caller-then-room locks, and a returning old owner marks the seat connected before approval can proceed. **Join as someone new** forgets the moved identity first.

**Files:** created the four files above and [seatClaims.test.ts](../src/tests/seatClaims.test.ts), [seatClaims.e2e.spec.ts](../tests/seatClaims.e2e.spec.ts), [seatClaims.setup.sql](../tests/seatClaims.setup.sql), [seatClaims.sql](../tests/seatClaims.sql), [seatClaims.database.test.ts](../tests/seatClaims.database.test.ts). Updated `src/platform/lib/clientRoom.ts`, `src/platform/lib/hostPlayBridge.ts`, `src/platform/pages/JoinPage.tsx`, `src/platform/pages/HostPage.tsx`, `src/platform/pages/HostPlayPage.tsx`, `src/platform/live.css`, `src/tests/clientRoom.test.ts`, `src/tests/hostPlayBridge.test.ts`, `tests/roomScreens.ts` and `tests/app.e2e.spec.ts`. v23 was later applied to testdb through `.github/workflows/migrate-testdb.yml`.

**How it works**

1. On the join page the player enters the room code and taps **I was already playing**.
2. They see names and avatars of away saved players, four per page, and pick theirs. This includes players waiting for the next game, not voluntary watchers. Connected players, displays, removed/disqualified/left players and the host's own seat are never listed.
3. The phone shows **Ask the host to let you back in**, with Cancel, and checks every 2.5 seconds, as display pairing does. The request ends after 3 minutes.
4. The host page, and the host's own player tab when open, shows **Grandma Rose wants to come back. Is it them?** with **Let them back in** and **No**. It plays a sound, works with a remote, does not pause the game and never appears on the TV page.
5. On approval the seat moves to the new phone with its cards, score, room wins and linked profile. The old phone is signed out of that seat.

| ID | Work | Done when |
| --- | --- | --- |
| SEAT-07 | v23 table `yay_seat_claims`: room, asking user, wanted seat, status, created and expiry times. Row-level security on and no direct access, like the other room tables. Rows go with the room | Only the functions below can read or write it |
| SEAT-08 | v23 functions. For the player: list away seats, ask, check, cancel. For the host: list waiting requests, answer. The answer checks again, under a lock, that the room is open, the seat is still away and not disqualified, and the asker has no seat and was not removed. It then moves the seat exactly as `yay_recover_player_v4` does, so the existing `rebindPlayer` code in all 26 games keeps working | Approving twice, two people asking for one seat, or the owner returning first never gives a seat to the wrong person |
| SEAT-09 | Stop an old phone from joining twice. Today a phone whose seat has moved reconnects by itself and would be added as a new player. v23 makes the join function refuse a user ID found in another seat's `recovery_lineage`, with a clear reason. The phone then shows **Your place moved to another phone** and offers **I was already playing** or **Join as someone new** | Waking the old phone never creates a duplicate player |
| SEAT-10 | Limits against pranks: one open request per anonymous identity, three per room, and no more requests from an identity the host has refused twice. Asking works in a locked room, because the seat already exists; joining as someone new still does not | Pending requests are bounded, and a stranger cannot enter a locked room without host approval; clearing browser data is not a physically verified-phone limit |
| SEAT-11 | Join-page screens for picking a name, waiting, refused and timed out. When nobody is away, say **Everyone is still connected. Wait a minute and try again**, because a dead phone takes a moment to show as away | Each screen fits a 360×640 phone without scrolling |
| SEAT-12 | Host prompt on the host page and a new message in [hostPlayBridge.ts](../src/platform/lib/hostPlayBridge.ts) for the host's player tab. The host page asks for waiting requests every 5 seconds while the room is open | The host can answer during any game from either place |

### Step C: remove the place code

Apply v23 to the backend before deploying a client with this step.

**Activation (owner decision, 2027-01-01):** the flow is on by default, including beta, ahead of real-phone acceptance. `VITE_CODELESS_RETURN_ENABLED` is a build-time switch, not a runtime permission or a new configuration system; only `false` restores the place-code behavior.

**On beta/testdb: SEAT-13 to SEAT-15, with v24 applied and post-retirement hosted browser checks passed.** The enabled join flow never sends or saves a client recovery credential, strips an older saved one, and removes its panel/copy controls and entry mode. Guides and Terms match the selected build. The approved [v24 migration](../supabase/migrations/20270116000000_yayplay_v24_retire_place_codes.sql) requires an explicit old-clients-retired confirmation before revoking old calls and clearing verifiers. A database constraint prevents an in-flight old request from recreating a verifier. Code-free v23 joins, host-approved claims and lineage remain supported.

**Alternatives considered:** initially keep retirement outside migration discovery until old clients retire; after explicit approval, promote the guarded SQL rather than bypass the guard or manually alter the hosted ledger. Keep the v23 client route, so the deployed beta remains compatible. Flag-off legacy clients cannot use a retired backend.

**Migration delivery correction:** PR #34 merged to beta (`b0ba23f`), but the first [hosted migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53163861401) stopped at the unchanged v24 guard because the hosted connection did not retain startup `options`; nothing was retired in that attempt. PR #35 merged as `84bd3d8` and deployed to beta. Its [corrected run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53165329448) applied v24, then stopped on missing profile INSERT permission. `scripts/apply-place-code-retirement.mjs` validates the beta/testdb target and both confirmations, generates a temporary copy with the approved setting inside v24's transaction, and lets the installed CLI apply it and record the ledger atomically. The committed migration stays unchanged. `tests/seatClaims.database.test.ts` verifies this exact staging path without startup options. `tests/profileHistory.sql` receives its separate quoted psql confirmation inside its own transaction.

**Delivery alternatives considered:** keep connection startup options (rejected by hosted evidence), apply SQL and repair the ledger in separate commands (avoidable partial-application risk), or generate the approved transaction prelude and retain CLI-owned ledger writes (chosen). This correction updates `.github/workflows/migrate-testdb.yml`, `scripts/apply-place-code-retirement.mjs`, its TypeScript contract `scripts/apply-place-code-retirement.d.mts`, `tests/seatClaims.database.test.ts`, `tests/profileHistory.sql` and these owning plan/testing documents; it adds no dependency or database change.

**Profile permission correction (approved and applied 2027-01-02):** the app's `src/platform/lib/profileAuth.ts` reads/upserts `yay_profiles`, and `src/platform/lib/profileHistory.ts` reads personal/public results. v8 created policies but omitted explicit client grants. The local scaffold assumed default grants which hosted testdb lacks. `supabase/migrations/20270117000000_yayplay_v25_profile_table_permissions.sql` grants only authenticated profile SELECT/INSERT/UPDATE and private-history SELECT, plus public Hall of Fame SELECT. Result writes stay server-only and all owner policies stay unchanged. The fixture assumption is removed. Real PostgreSQL checks reproduce the missing grant; local and hosted SQL verify owner upsert/read, cross-owner and anonymous denial, public reading, server-only result writes and existing history/erasure behavior. Hosted verification rolled back every fixture. Google/email sign-in remains separate and unverified.

**Profile alternatives considered:** add broad default grants (unnecessary access), change profile operations to new RPCs (unnecessary API change), or explicitly grant only the existing clients' required operations (chosen). Files: the new v25 migration, `.github/workflows/migrate-testdb.yml`, `tests/seatClaims.setup.sql`, `tests/seatClaims.database.test.ts`, `tests/profileHistory.sql`, `AGENTS.md`, `README.md` and the owning PRD, architecture, database, plan, testing guide and P13 checklist. No dependency, table or client behavior is added.

**Retirement files:** move `scripts/20270116000000_yayplay_v24_retire_place_codes.sql` to `supabase/migrations/20270116000000_yayplay_v24_retire_place_codes.sql`; update `.github/workflows/migrate-testdb.yml`, `tests/seatClaims.database.test.ts` and the owning plan, architecture, database, testing guide and P13 checklist. The earlier build also updated `src/games/yuno/YunoGuide.tsx`, `src/platform/pages/LegalPage.tsx` and the other product guides. Legacy client code remains for backends not yet retired; do not deploy it with the switch off against testdb after v24.

**Hosted verification files:** add `tests/return.hosted.spec.ts` for a same-browser player return, saved host match reopening, approved different-browser transfer and old-identity fencing in one room. Add `tests/profileHistory.sql` for rolled-back synthetic identity/profile fixtures on the real hosted schema; update `tests/seatClaims.setup.sql` and the existing database harness to validate it locally. The SQL checks link-token single use, normal/draw/solo/DQ/walkover results, idempotency, owner-only reading, opt-out, deletion/re-import blocking, sign-out unlinking and profile erasure. It supplies SQL JWT identity context, not Google/email authentication, so provider sign-in remains open.

**Card-action investigation:** the authority correctly rejects a tap overtaken by another player's last-card call and accepts a new action after synchronization; `src/tests/authority.test.ts` covers this race. The hosted runner previously mistook a still-visible old error notice for a new failure, refusing its second bounded recovery attempt. `tests/party.hosted.spec.ts` now dismisses the old notice before a new action and keeps the same four-recovery limit. No stale-version, authorization or rate-limit checks were relaxed.

| ID | Work | Done when |
| --- | --- | --- |
| SEAT-13 | In the enabled build, remove **Get my place back**, **My place code**, the copy button and the saved code. Until SEAT-14, v23 generates the opaque legacy verifier server-side; the client never sends, receives or keeps it | No enabled screen mentions a code other than room and TV codes |
| SEAT-14 | In a later migration, once no phone runs the old app: stop access to `yay_recover_player_v3` and `v4`, clear the stored code checks and stop requiring the code to join. Keep `recovered_from` and `recovery_lineage`, which step B uses | Old recovery calls are refused; joining and step B still work |
| SEAT-15 | Update [PRD.md](PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md), [REALTIME_AND_DB.md](REALTIME_AND_DB.md), [UI_UX_DESIGN.md](UI_UX_DESIGN.md), [the yUno guide](GAME_DESIGNS_CARD.md), [testing](TESTING_AND_DEPLOYMENT.md), the [P13 checklist](P13_RELEASE_CHECKLIST.md) and the Terms | Remaining recovery-code mentions are rollout history or the explicit flag-off compatibility branch, not guidance for the enabled build |

### Decisions needed before building

All five recommendations below were accepted by the owner. The full gated local build was subsequently requested and approved after a fresh plan review. Approval is not release approval. The owner later approved retiring the place code on 2027-01-01, before the real-phone checks in the fourth row; those checks are still open.

| Decision | Recommendation |
| --- | --- |
| Is one player per browser acceptable? Two people could no longer play from two tabs of one browser; they would use two browsers or a private window | Yes. Each person normally has a phone |
| Should the seat reopen by itself, or ask first? | By itself from the room link; ask from the home page or `/join` |
| Should the host approve every return on a different phone? | Yes. Names are visible to everyone, so a name alone must not open someone's cards |
| Remove the place code completely? | Yes, after steps A and B are proven on real phones |
| Release as one change or three? | Three. Step A alone fixes the likeliest case and needs no migration |

### Checks

- **Unit tests:** storage fallback and the one-time move, separate keys for each role, forgetting after 24 hours, and the one-tab rule.
- **SQL tests** on a temporary local database: every case in SEAT-08 to SEAT-10, plus expired rooms, linked profiles and who may call each function.
- **Browser tests** with simulated host, TV and phones: close and reopen each page in the lobby, mid-game and on a result screen; change phone mid-game with a private hand in yUno and one other game; wake the old phone afterwards.
- **Real devices:** Android Chrome, iPhone Safari, and a laptop running the host and TV pages together. Include a phone with its battery removed or switched off, and measure how long it takes to show as away.
- Hosted tests already use a separate browser context for each person, so step A should not break them.

### Limits

- Moving the **host** to another device is not included. If the host's device dies, the match ends; the running game and its saved copy belong to that device's sign-in.
- A private window forgets everything when closed. A QR scanner that opens its own browser counts as a different phone. Both use step B.
- No new dependency or paid service is needed. Requests use database calls, not Realtime messages.
- Request limits apply to anonymous identities, not physically verified phones. Clearing browser data can create a fresh identity; the host must recognize who is asking.
- **Still gated:** real-phone/TV acceptance and Google/email profile sign-in. v24/v25 are applied and hosted return/history checks passed; main/live remains separately gated.

## Next two games: Tambola and City Maharaja

**Status: both games are on beta.** The owner approved the rules and gave go-ahead for both builds on 2027-01-02. PR #38 merged Tambola and City Maharaja into beta, and v26/v27 are applied to testdb. Automated checks and review gates passed; real-family device acceptance remains open. The full rules are in the category guides: [Tambola](GAME_DESIGNS_PARTY.md#tambola) and [City Maharaja](GAME_DESIGNS_BOARD.md#city-maharaja).

### Decisions for these games

| Topic | Decision |
| --- | --- |
| Order | Tambola first, then City Maharaja, released separately |
| Look | Both follow the existing games: a 3D board with a full 2D version on the shared screen, and the standard phone layout |
| Tambola | 2–10 players, the current room limit; tap to mark by default; points only, never money |
| City Maharaja | 2–6 players; 20 rounds by default; simple trades included; no auctions or mortgages in version 1 |
| City economy | Starts at ₹1,20,000; boards use K/L shorthand and phones show Indian-comma amounts |
| Khabar | Friendly is the default; a Risky 16-card mix is optional |
| City Maharaja theme | Indian cities and everyday scenes, with an original board, cards and art. No map outline of India |
| Names | IDs `tambola` and `city-maharaja`. City Tycoon and City Moguls were rejected because games already use them |

A web search on 2027-01-02 found no game called City Maharaja. That is not legal clearance: trademark registers still need checking as part of P14.

### Existing patterns to follow

| Part | Use |
| --- | --- |
| Rules | `GameModule` in [adapter.ts](../src/games/adapter.ts), in the game's own folder with `logic.ts`, `HostView.tsx` and `PhoneView.tsx` |
| Registration | [registry.ts](../src/games/registry.ts), [adapters.ts](../src/games/adapters.ts), [adapterViews.tsx](../src/games/adapterViews.tsx) with lazy loading, and [GameGuide.tsx](../src/platform/components/lobby/GameGuide.tsx) |
| Shared screen | `GameStage` in [layout.tsx](../src/games/layout.tsx), with the board in [SceneBoard.tsx](../src/platform/components/three/SceneBoard.tsx): a 3D scene plus a `flat` 2D board, the 3D/2D button and the automatic change to 2D |
| 3D scene | The shared table, lighting and theme colours from [TabletopFrame.tsx](../src/platform/components/three/TabletopFrame.tsx). Draw the printed board as one texture, as [Snakes and Ladders](../src/games/snakes-and-ladders/HostView.tsx) does, to keep TVs fast |
| Phone | `PhonePad`, `Fit` and `FitTiles` from [layout.tsx](../src/games/layout.tsx); flat 2D only, with no scrolling |
| Dice | [DieFace2D.tsx](../src/games/snakes-and-ladders/DieFace2D.tsx) for 2D, and the Snakes and Ladders die and pawn for 3D |
| Turns, sounds and results | [gameInfo.ts](../src/games/gameInfo.ts) and [useGameSounds.ts](../src/games/useGameSounds.ts) |
| Artwork | `public/game-art/` and `public/game-icons/`; the category default shows until original art is supplied |

### Build steps

| ID | Work | Done when |
| --- | --- | --- |
| TAMB-01 | Migration v26 adds `tambola` to `yay_allow_game_key`; generalise the testdb workflow after v25 | Applied to testdb in migration run 53200176812; the allow-list returned true |
| TAMB-02 | Rules: tickets, calling, claims, sharing, pause and ending | Passed focused and full unit tests, including 2,000 tickets, every prize, shared/late/wrong claims, privacy, pause and stale calls |
| TAMB-03 | Shared screen in 3D and 2D, with the caller voice | Passed 960×540 layout and 3D-loss fallback tests |
| TAMB-04 | Phone tickets, marking and claims | Passed 360×640 and 844×390 layout with 10 players and no scrolling |
| TAMB-05 | Registration, rules popup, documents and existing tests | Passed 383 unit tests, build, safeguard tests and 136 browser tests; catalogue has 27 games |
| TAMB-06 | Family play test on real phones and a TV | Owner accepts |
| CITY-01 | Migration v27 adds `city-maharaja` | Applied to testdb with v26 in migration run 53200176812; the allow-list returned true |
| CITY-02 | Rules: movement, rent, building, cards, debt and ending | Passed exact-money, 60-second liquidation, out-player and ending tests |
| CITY-03 | Trades | Passed accepted, declined, timed-out and stale-offer tests |
| CITY-04 | Balance check with at least 1,000 automatic games for each player count | Passed 5,000 ending games; owner balance review remains open |
| CITY-05 | Shared screen in 3D and 2D | Passed 960×540 layout and 3D-loss fallback tests |
| CITY-06 | Phone tabs: Turn, My places and Trade | Passed 360×640 and 844×390 layout with six players and no scrolling |
| CITY-07 | Registration, rules popup, documents and existing tests | Passed build, safeguard tests and 138 browser tests; catalogue has 28 games |
| CITY-08 | Family play test on real phones and a TV | Owner accepts |

**Database first.** These games change step 7 of the [standard steps](#standard-steps-for-every-new-game). Merging to `beta` deploys the client, and the migration workflow runs only from `beta`, so a small database-only pull request goes first. Otherwise games finished in the gap cannot save a result.

### Traps to avoid

- **`data.current` is a player index** in the shared turn code. Tambola must name its called number something else.
- **Tambola marks stay on the phone.** Each normal action resends the public state and every private state. The estimate without marks is already about 7,000 messages for a full 10-player game.
- **A wrong Tambola claim is an accepted action** that sets the two-number wait. A rejected action would change nothing, and shows the host player an error.
- **Tickets are private.** Send each one only through `privateSnapshot`, never in the public state.
- **Two voices.** The host page and `/display` draw the same view, so speech must be off by default on `/display`.
- **Store City Maharaja ownership by seat number, not player ID,** so a player returning on another phone keeps everything.
- **Every City Maharaja action carries its turn number,** so a repeated tap cannot roll or buy twice.
- **During a trade, `turnOrder` must name the person answering.** During a debt it stays with the player who owes.
- **Notice wording sets off effects.** Words such as "wrong", "boom", "bust" and "snake" shake the shared screen, so choose notices and card text with care.

### Checks

- Unit tests for the rules, plus the existing suites. Tambola updates the 26-game expectations and adds sample moves to [gameStates.ts](../tests/gameStates.ts); City Maharaja will do the same.
- Thousands of generated tickets follow the ticket rules, and no player's private state contains another player's ticket.
- Host refresh resumes each stage with the right time left, including a paused Tambola game.
- The largest public state stays under 8 KiB, and the saved match under 64 KiB.
- In the 3D view: pieces settle correctly with reduced motion, and losing 3D mid-game changes to 2D without losing play.
- The game picker still meets its remote-control press limit with one more Party and one more Board game.
- `npm test`, `npm run build`, the migration and release-path checks, and the full browser suite. Automated checks do not replace TAMB-06 and CITY-08.

## Next 14 games

**Status: planned.** The owner approved these rules on 2027-01-02. No code, migration, content list or artwork exists yet, and each build needs the owner's go-ahead. Every game can be built on its own, apart from the dependencies below. Full rules are in the category guides, linked in the table.

### Shared steps

| ID | Work | Needed by | Done when |
| --- | --- | --- | --- |
| PICK-01 | Regroup the game picker. The app would have 42 games, and Party alone would grow from 11 to 18. Proposed new groups: Dice and Talking | Before a new game breaks the remote-control press limit in [layout.e2e.spec.ts](../tests/layout.e2e.spec.ts) | Any game still starts within 15 presses; the owner approves the groups |
| SIDE-01 | Save results for two sides: a new settlement function with several winners, and the matching history | Night in the Village, Secret Word Teams | Database tests pass for valid and invalid sides; existing results are unchanged |
| SIDE-02 | Show side results: "You won!" for the whole winning side, room wins for each winner, and no Hall of Fame entry | Same | Host, phone and history screens are tested |

Today a match can save one winner, a draw, or everyone winning or losing together. It cannot save one side winning and the other losing.

### Build order

Play-test with family after each group before starting the next.

| Group | ID | Game and rules | Game key | Players | Size | Work specific to this game |
| --- | --- | --- | --- | ---: | --- | --- |
| A | RAJA | [Raja Mantri Chor Sipahi](GAME_DESIGNS_PARTY.md#raja-mantri-chor-sipahi) | `raja-mantri-chor-sipahi` | 4–10 | Small | Fair role rotation; witness |
| A | FILM | [Filmy Charades](GAME_DESIGNS_PARTY.md#filmy-charades) | `filmy-charades` | 3–10 | Small | 1,500 films; no repeats in a room |
| A | LIAR | [Liar's Dice](GAME_DESIGNS_BOARD.md#liars-dice) | `liars-dice` | 2–6 | Small | Private dice; smallest legal raise |
| B | CARR | [Carrom](GAME_DESIGNS_BOARD.md#carrom) | `carrom` | 2–4 | Medium | New physics for 20 pieces; packed paths |
| B | FIVE | [Five Dice](GAME_DESIGNS_BOARD.md#five-dice) | `five-dice` | 2–8 | Small | Everyone rolls at once; box scoring |
| B | PAGE | [On the Same Page](GAME_DESIGNS_PARTY.md#on-the-same-page) | `on-the-same-page` | 3–10 | Small | 100 scales; clue checks |
| C | MOST | [Who's Most Likely To?](GAME_DESIGNS_PARTY.md#whos-most-likely-to) | `most-likely-to` | 3–10 | Small | 150 kind prompts; private skip |
| C | HIDE | [Hidden Word Race](GAME_DESIGNS_WORD.md#hidden-word-race) | `hidden-word-race` | 2–8 | Small | 1,000 words; repeated-letter marking |
| C | CALL | [Call Break](GAME_DESIGNS_CARD.md#call-break) | `call-break` | 4 | Medium | Legal-card rules; scores in tenths |
| D | NITE | [Night in the Village](GAME_DESIGNS_PARTY.md#night-in-the-village) | `night-in-the-village` | 5–10 | Medium | After SIDE-02; role balance |
| D | TEAM | [Secret Word Teams](GAME_DESIGNS_WORD.md#secret-word-teams) | `secret-word-teams` | 4–10 | Medium | After SIDE-02; teams and secret map |
| E | FUNY | [Funny Answers](GAME_DESIGNS_PARTY.md#funny-answers) | `funny-answers` | 3–8 | Small | 200 prompts; host can hide an answer |
| E | RAIL | [Railway Routes](GAME_DESIGNS_BOARD.md#railway-routes) | `railway-routes` | 2–5 | Large | Original board; longest line; balance |
| E | WHER | [Where in India?](GAME_DESIGNS_PARTY.md#where-in-india) | `where-in-india` | 2–8 | Medium | **Blocked** until the map passes a legal check |

### Steps for each game

Use the game's ID with these step numbers, such as RAJA-01. Follow the [existing patterns](#existing-patterns-to-follow) used for Tambola and City Maharaja.

| Step | Work | Done when |
| --- | --- | --- |
| 01 | A migration adds the game key, using the next free number when the build starts | Safeguard tests pass; it is applied to testdb before the game is merged |
| 02 | Rules in the game's own folder, and any content list | Unit tests cover scoring, ties, every ending, timeouts and an away player at every stage |
| 03 | Shared screen: 3D with a full 2D version, or 2D only where the rules say so | Every stage fits a 960×540 TV with the most players |
| 04 | Phone screen | Every stage fits 360×640 and 844×390 without scrolling |
| 05 | Registration, rules popup, documents and existing tests | `npm test`, `npm run build`, the migration and release-path checks and the full browser suite pass |
| 06 | Family play test on real phones and a TV | Owner accepts |

Each game has its own pull requests: the migration first, then the game.

### Extra checks

- **Secrets.** For every game with private roles, dice, cards, words or maps, a test proves that no other player's private state and no public state contains them.
- **Filmy Charades.** Acted films do not return after **Play again**, another game or a host refresh, and a new room starts fresh. Every list entry is unique, at most 8 words long, and has a level and decade.
- **Carrom.** No piece leaves the board or overlaps another at rest. The busiest shot stays under the 8 KiB message limit.
- **Call Break.** Across thousands of dealt hands there is always at least one legal card, and each deal has 13 tricks.
- **Night in the Village and Railway Routes.** At least 1,000 automatic games for each player count; the owner reviews the balance.
- **Railway Routes.** Every city can be reached, and every journey can be finished.

### Traps to avoid

- **The host's own secrets.** When the host also plays, **Show my controls** puts private controls beside the shared board. Games with secret roles, words or maps need a clear warning to use another phone or the separate controller tab.
- **No repeats needs new storage.** Each match starts with fresh state, so Filmy Charades must keep its acted films on the host device for the room, and clear them when the room ends.
- **The film list is large.** Rules load with the app, so measure the download size and load the list only when needed.
- **Carrom cannot reuse the old physics as it is.** Mini-Golf moves one ball with walls, and Bumper Blobs moves equal pieces without walls. Carrom needs both, plus pockets and a heavier striker. Send only the pieces that moved.
- **Saved points cannot be negative.** Call Break and Railway Routes must rank on the real total and save at least 0.
- **Typed text reaches the TV** in Funny Answers, On the Same Page and Secret Word Teams. Keep length limits, and let the host remove it.
- **Exact player count.** Starting Call Break with more than 4 connected players is refused, so the lobby must say why.

### Content and names

- **Films.** Start from Wikidata, whose data is free to reuse (CC0), ordered by how widely each film is covered. Add good ideas from charades lists, but make our own selection. Remove films that are not Bollywood, English translations of names, repeated names and adult titles. The owner reviews the whole Kids mode list and about 50 films from each level.
- **All other lists** are original and get an owner review before release.
- **Names are working titles.** None has been checked against trademark registers. Check each before its migration, because the key is saved with results. Film names and the map are part of the P14 legal review.

## Plan for the remaining games

Six games were planned with the owner on 2026-12-31 and all six are now built and on `beta`, with their migrations applied to testdb. Detailed rules live in the category guides. The decisions and order below are kept as a record.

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
| 1 | [Bomb Defuse](GAME_DESIGNS_PARTY.md#bomb-defuse) | **On beta.** Added the team win/loss result: v17 migration, settlement, history screen | — |
| 2 | [Sneak Peek](GAME_DESIGNS_CARD.md#sneak-peek) | **On beta**, built ahead of step 1 | — |
| 3 | [Mini-Golf Showdown](GAME_DESIGNS_PARTY.md#mini-golf-showdown) | **On beta.** Added a small physics module, the aim control and 18 courses | — |
| 4 | [Bumper Blobs](GAME_DESIGNS_PARTY.md#bumper-blobs) | **On beta.** Added blob-to-blob bouncing; shares the aim controls and replay with Mini-Golf | Step 3 |
| 5 | [Doodle Dash](GAME_DESIGNS_CREATIVE.md#doodle-dash) | **On beta.** Added stream actions for drawing, a 300-word list, guessing and scoring | — |
| 6 | [Shape & Guess](GAME_DESIGNS_CREATIVE.md#shape--guess) | **On beta.** Added the 3D builder and viewer; moved the shared guessing rules to their own folder; renamed `3d-pictionary` | Step 5 |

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
- The shared catalogue, shared settings, generic game adapter and shared TabletopFrame and Confetti components are approved for implemented games.
- The 49 owner-supplied avatar set stays validated against migration and runtime IDs.
- The original “Arcade at Night” and premium yUno card concept remain visual baselines. “3D Tactile Tabletop Realism” supersedes the earlier card concept as the current UI direction.
- The earlier no-database constraint is superseded by the owner-approved Supabase architecture.
- The earlier Hall of Fame placeholder is superseded by a database-backed leaderboard; v14 is what first fills it with results.
- The earlier phone-side Three.js exclusion is superseded; approved player-hand 3D is optional and must retain a 2D fallback.
- P09 same-host recovery is implemented for all games and on beta. Hosted and physical-device acceptance remain open; v14 alone did not complete it.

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

P09 first covered yUno only, using the v6 saved-copy functions. It now covers every game; see [known gaps closed](#known-gaps-closed). Hosted yUno saved-match recovery passed; hosted recovery for other games and real-device acceptance remain open.

### P10-P12: profiles, history and publication

The P10-P12 screens and tables reached beta earlier, but a later review found that nothing ever wrote a match result, so history and Hall of Fame stayed empty. PR #30 added the missing parts in code and v14 SQL:

- P10: separate profile auth, `/profile`, alias/avatar preferences and profile sign-in.
- P11: forward-only seat/profile linking, personal history, opt-in, erasure and sign-out unlinking.
- P12: host publish choice, profile opt-in, settlement history, public Hall of Fame data and latest-100 display grouping.

The exact RPC names and table behavior are in `20270106000000_yayplay_v14_results_history.sql`. These additions are **on beta/testdb**, with v25 profile permissions applied. Hosted rollback-only SQL verified linking, history/publication, owner privacy, opt-out and erasure. Google/email sign-in and signed-in browser-screen acceptance remain open.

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

### Rooms and seats no longer time out

Players reported frequent timeouts on the host and player screens, and could not rejoin after a refresh (2026-12-31). The owner chose: rooms stay open for 24 hours after the host was last seen, and a dropped player keeps the seat until they leave or the host removes them. **On beta;** the v22 migration is applied to testdb.

| Cause | Fix |
| --- | --- |
| A host refresh in the lobby or on a result screen forgot the room | The host page returns to the room by itself |
| After a refresh, a host who also plays lost their seat and phones ignored the next game | The host seat is kept, and lobby updates carry on from the clock |
| A hidden host tab was slowed to one update a minute, so its player tab said the host had gone | Host timers and the heartbeat run in a web worker |
| The room closed after five minutes without the host; lobby seats after 60 seconds | v22: 24 hours; seats kept |
| One failed connection attempt was final, and a closed channel never reopened | 30 seconds of patience when joining, then automatic reconnecting |
| Nothing but the timeout freed a seat | **Leave room** frees it at once |

See [staying connected](REALTIME_AND_DB.md#staying-connected). Still to do: try it on real phones and TVs with testdb.

## Verification record

Newest records first. This table stops at 2026-12-31; later results are in the [testing guide's record](TESTING_AND_DEPLOYMENT.md#verification-record).

| Date | Scope | Result |
| --- | --- | --- |
| 2026-12-31 | UI/UX audit at `aa168cf`: all 26 games on simulated host, TV and phone screens in Chromium, with 3D on and off | **Issues found:** 27 items, UX-01 to UX-27; Simon Says crashed in both runs. Not real-device or hosted verification |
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

- A match resumes only on the same host device and browser. Hosted resume has been tried with yUno only.
- The word lists are not complete; the host decides unlisted answers, including their own if they also play.
- Simon Says sends the sequence during playback for the shared screen, so browser tooling can still record it then.
- The daily cleanup-history job's first scheduled run on testdb has not been confirmed, and cleanup monitoring is still open.
- Saved history is checked on hosted testdb by rolled-back SQL only. The signed-in screens, live OAuth/OTP, real mobile data and physical devices are not covered.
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
