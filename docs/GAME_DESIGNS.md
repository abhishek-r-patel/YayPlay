# YayPlay games: catalogue and shared rules

This is the catalogue for the 28 games currently listed by the app. The game registry (`src/games/registry.ts`) decides the current name, category, availability, player range and lobby settings. The game logic decides how a playable game actually works. When an older design note disagrees with either, follow the code and the difference is recorded in that game's entry.

## Where to look

- [Board games](GAME_DESIGNS_BOARD.md)
- [Card games](GAME_DESIGNS_CARD.md)
- [Party games](GAME_DESIGNS_PARTY.md)
- [Creative games](GAME_DESIGNS_CREATIVE.md)
- [Puzzle games](GAME_DESIGNS_PUZZLE.md)
- [Word games](GAME_DESIGNS_WORD.md)

See also the [platform architecture](ARCHITECTURE.md), [Realtime and database rules](REALTIME_AND_DB.md), and [UI design](UI_UX_DESIGN.md).

## Catalogue and current status

The registry lists 28 playable games and none Coming Soon. “Playable” describes the registry and code at this revision; it is not a promise that every revision has been deployed or independently tested on real devices. Tambola and City Maharaja await their beta migrations and merge; the `beta` branch still has 26 games. Main/live production promotion, multi-device acceptance for the newer games, and physical-device checks remain open.

| ID | Game | Category | Players | Listed duration | Status |
| --- | --- | --- | ---: | --- | --- |
| `battleships` | [Battleships](GAME_DESIGNS_BOARD.md#battleships) | Board | 2–6 | 10 min | Playable |
| `city-maharaja` | [City Maharaja](GAME_DESIGNS_BOARD.md#city-maharaja) | Board | 2–6 | 30–45 min | Playable |
| `dots-and-boxes` | [Dots and Boxes](GAME_DESIGNS_BOARD.md#dots-and-boxes) | Board | 2–4 | 10 min | Playable |
| `four-in-a-row` | [Four in a Row](GAME_DESIGNS_BOARD.md#four-in-a-row) | Board | 2 | 5–10 min | Playable |
| `ludo-blitz` | [Ludo Blitz](GAME_DESIGNS_BOARD.md#ludo-blitz) | Board | 2–4 | 10–20 min | Playable |
| `noughts-and-crosses` | [Noughts and Crosses](GAME_DESIGNS_BOARD.md#noughts-and-crosses) | Board | 2 | 5 min | Playable |
| `snakes-and-ladders` | [Snakes and Ladders](GAME_DESIGNS_BOARD.md#snakes-and-ladders) | Board | 2–6 | 15 min | Playable |
| `bluff-cheat` | [Bluff / Cheat](GAME_DESIGNS_CARD.md#bluff--cheat) | Card | 2–8 | 10 min | Playable |
| `sneak-peek` | [Sneak Peek](GAME_DESIGNS_CARD.md#sneak-peek) | Card | 2–8 | 8 min a round | Playable |
| `make-21` | [Make 21](GAME_DESIGNS_CARD.md#make-21) | Card | 2–6 | 10 min | Playable |
| `snap` | [Snap!](GAME_DESIGNS_CARD.md#snap) | Card | 2–8 | 5 min | Playable |
| `yuno` | [yUno](GAME_DESIGNS_CARD.md#yuno) | Card | 2–10 | — | Playable |
| `doodle-dash` | [Doodle Dash](GAME_DESIGNS_CREATIVE.md#doodle-dash) | Creative | 3–8 | 15 min | Playable |
| `shape-and-guess` | [Shape & Guess](GAME_DESIGNS_CREATIVE.md#shape--guess) | Creative | 3–8 | 15 min | Playable |
| `bomb-defuse` | [Bomb Defuse](GAME_DESIGNS_PARTY.md#bomb-defuse) | Party | 2–8 | 10 min | Playable |
| `bomb-pass` | [Bomb Pass](GAME_DESIGNS_PARTY.md#bomb-pass) | Party | 2–8 | 5 min | Playable |
| `bumper-blobs` | [Bumper Blobs](GAME_DESIGNS_PARTY.md#bumper-blobs) | Party | 2–8 | 5–15 min | Playable |
| `colour-clash` | [Colour Clash](GAME_DESIGNS_PARTY.md#colour-clash) | Party | 2–8 | 5 min | Playable |
| `fib-finder` | [Fib Finder](GAME_DESIGNS_PARTY.md#fib-finder) | Party | 2–8 | 5 min | Playable |
| `hot-potato-meteor` | [Hot Potato Meteor](GAME_DESIGNS_PARTY.md#hot-potato-meteor) | Party | 2–8 | 5 min | Playable |
| `mini-golf-showdown` | [Mini-Golf Showdown](GAME_DESIGNS_PARTY.md#mini-golf-showdown) | Party | 2–8 | 5–30 min | Playable |
| `pass-the-poison` | [Pass the Poison](GAME_DESIGNS_PARTY.md#pass-the-poison) | Party | 2–8 | 8 min | Playable |
| `quiz-show` | [Quiz Show](GAME_DESIGNS_PARTY.md#quiz-show) | Party | 2–8 | 10–20 min | Playable |
| `simon-says` | [Simon Says](GAME_DESIGNS_PARTY.md#simon-says) | Party | 2–8 | 5 min | Playable |
| `tambola` | [Tambola](GAME_DESIGNS_PARTY.md#tambola) | Party | 2–10 | 10–20 min | Playable |
| `memory-match` | [Memory Match](GAME_DESIGNS_PUZZLE.md#memory-match) | Puzzle | 1–6 | 5 min | Playable |
| `category-crunch` | [Category Crunch](GAME_DESIGNS_WORD.md#category-crunch) | Word | 2–8 | 6 min | Playable |
| `word-rush` | [Word Rush](GAME_DESIGNS_WORD.md#word-rush) | Word | 2–8 | 10 min | Playable |
| `—` | **Total** | — | — | — | **28 playable** |

The library's listed durations are estimates, not timers. A blank duration means that the registry does not provide an estimate.

## Shared rules for the built games

- A room can play multiple games without players joining again. The host browser owns game state and validates actions. The host page must stay open and connected; see the host refresh rule below.
- The host/shared display shows public information. A player's phone receives only its permitted private state, such as its own hand or board. Spectators can watch public information but do not take actions or count in standings.
- Players take turns only when a game says it is their turn. Timed games use the selected game clock; when time expires, the specific game's documented effect happens. A disconnected player usually keeps their seat; disconnection is not the same as voluntarily leaving.
- **Away players.** When a game is waiting for one player's turn or choice and that player has been disconnected for 60 seconds, the host makes a safe move for them. The host can also press **Skip _name_** at once. Each game entry says what the safe move is. Timed rounds that everyone plays together simply run out. Nothing is moved while every player is away.
- **Host refresh.** The host saves the match about every two seconds. After a refresh the host page returns to the same room and carries on: players keep their seats and timers continue from where they stopped, though the last moment before the refresh can be lost. Closing the host tab pauses play; reopen `/host` on the same device and choose **Go back to room**. The room stays open for 24 hours after the host was last seen. Doodle Dash and Shape & Guess resume with a blank canvas.
- The host selects a playable game and its available settings in the lobby. Defaults and valid choices belong to each registry entry, and each game applies its own validation. No room-wide kids-mode or generic round/time setting is implied.
- Each game settles its own points and placements. Points need not share a common scale. Equal scores may tie, finish order may determine ranks, or a game may use a separate winner rule; see the game entry. Bomb Defuse is a team game: everyone wins or loses together.
- **Screens.** Every game uses the same two layouts: the TV shows a title, the countdown, the board and the players beside it, and the phone shows whose turn it is, the board and the buttons. Each fits one screen without scrolling. The player list marks who is playing now and who is next. See [UI and UX design](UI_UX_DESIGN.md).
- **3D and 2D.** Every 3D board has a full 2D version, chosen with one button and used by itself when 3D is missing, lost or slow. Reduced-motion settings stop scene animation.
- **Next round.** In Quiz Show, Colour Clash, Simon Says, Fib Finder, Word Rush, Category Crunch and Make 21, results stay up for 8 seconds, then the next round starts by itself. Only the host screen can skip the wait; players cannot. yUno still waits for the host.
- **Results.** After a round each phone shows that player's own result and points. At the end each phone shows "You won!" or the player's place, and everyone's places. Doodle Dash and Shape & Guess keep the last picture and its word on the TV behind the final scores.
- **Words to check.** In Word Rush and Category Crunch a long list is split into pages instead of scrolling. The host turns them; other screens turn them every 5 seconds.
- **Countdowns.** Every timed stage shows its time left on the TV and phones. Two are deliberately not shown: the Bomb Pass and Hot Potato Meteor fuses, and when Snap! deals its next card.
- **Play again.** At the end the host can press **Play again** for the same game, settings and connected players, or **Choose another game**. Room wins carry on.
- Personal match history and Hall of Fame results require a linked optional profile. Guest play does not require an account. The history work is on beta and testdb. Its database rules are checked there, but sign-in and the history screens have not been tried; see the owning implementation and release documents for status.

## Shared settings index

All choices below are in `registry.ts`. “Off” means there is no turn deadline. A round timer is different from a turn timer.

| Games | Lobby settings |
| --- | --- |
| Four in a Row; Noughts and Crosses | Match series: best of 1/3/5 (default 1); turn timer Off/30/60 seconds (default Off) |
| Dots and Boxes | Grid: 3×3/4×4/5×5 boxes (default 4×4); turn timer Off/30/60 seconds (default Off) |
| Snakes and Ladders | Board: Classic/Turbo/Gauntlet (default Classic); turn timer Off/30/60 seconds (default Off) |
| Ludo Blitz | Mode: Blitz (2 tokens)/Classic (4 tokens), default Blitz; finish: First to finish/Full podium, default First to finish; turn timer Off/30/60 seconds, default Off |
| Battleships | Fleet: Fast/Classic/Heavy/Asymmetric (default Classic); turn timer Off/30/60 seconds, default Off |
| yUno | Match: Classic 500/Quick game/Full podium (default Classic 500); turn timer Off/30/60/90 seconds (default Off) |
| Sneak Peek | Match length 1/3/5 rounds or play to 100 (default 1 round); turn timer Off/30/60 seconds (default 30) |
| Snap! | Deal speed Fast 1.0s/Normal 1.5s/Relaxed 2.2s (default Normal); the matching-rank claim window is always 2.2s |
| Make 21 | Rounds 1/3/5/10 (default 5); turn timer Off/30/60 seconds (default Off) |
| Quiz Show | Pack Mixed/General/Pop Culture & Tech/Science & Geography (default Mixed); rounds 3/5/7/10 (default 5); question time 15/20/30s (default 20); optional Kids mode |
| Colour Clash | Rounds 3/5/7/10 (default 5); round time 10/15/20s (default 15); optional Kids mode |
| Simon Says | Rounds 3/5/7/10 (default 5) |
| Fib Finder | Rounds 3/5/7/10 (default 5); optional Kids mode |
| Word Rush | Rounds 3/5/7/10 (default 5); round time 30/45/60/90s (default 60); optional Kids mode |
| Category Crunch | Rounds 3/5/7/10 (default 5); round time 15/20/30s (default 20); optional Kids mode |
| Memory Match | Deck Animals/Shapes & Icons (default Animals); board 12/16 cards (default 16); time 60/90/120/180s (default 120) |
| Bomb Defuse | Bombs 3/5 (default 3); time per bomb 120/180/240s (default 180); difficulty Easy/Normal/Hard (default Normal) |
| Mini-Golf Showdown | Holes 3/6/9/18 (default 3); 30 seconds per shot (fixed) |
| Bumper Blobs | Rounds 3/5/7 (default 3); 15 seconds to aim (fixed) |
| Doodle Dash | Turns each 1/2/3 (default 1); drawing time 60/80/100s (default 80); optional Kids mode |
| Shape & Guess | Turns each 1/2/3 (default 1); building time 60/80/100s (default 100); optional Kids mode |
| Bomb Pass; Hot Potato Meteor; Pass the Poison; Bluff / Cheat | No lobby settings |

## Earlier game-name note

The original app design used “Color Clash Cards” for the UNO-style card game now called yUno. “Colour Clash” is a separate playable word-and-colour reaction game. Keep their names and rules distinct.

## Planned titles

Tambola and City Maharaja are now in the catalogue and counts above; they await only beta release and hosted migration application. Add new ideas here only after planning with the owner.

The 14 games below have approved rules but are not built, so they are not in the catalogue or counts. Their categories may change when the picker is regrouped. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

| ID | Game | Category | Players |
| --- | --- | --- | ---: |
| `raja-mantri-chor-sipahi` | [Raja Mantri Chor Sipahi](GAME_DESIGNS_PARTY.md#raja-mantri-chor-sipahi) | Party | 4–10 |
| `filmy-charades` | [Filmy Charades](GAME_DESIGNS_PARTY.md#filmy-charades) | Party | 3–10 |
| `liars-dice` | [Liar's Dice](GAME_DESIGNS_BOARD.md#liars-dice) | Board | 2–6 |
| `carrom` | [Carrom](GAME_DESIGNS_BOARD.md#carrom) | Board | 2–4 |
| `five-dice` | [Five Dice](GAME_DESIGNS_BOARD.md#five-dice) | Board | 2–8 |
| `on-the-same-page` | [On the Same Page](GAME_DESIGNS_PARTY.md#on-the-same-page) | Party | 3–10 |
| `most-likely-to` | [Who's Most Likely To?](GAME_DESIGNS_PARTY.md#whos-most-likely-to) | Party | 3–10 |
| `hidden-word-race` | [Hidden Word Race](GAME_DESIGNS_WORD.md#hidden-word-race) | Word | 2–8 |
| `call-break` | [Call Break](GAME_DESIGNS_CARD.md#call-break) | Card | 4 |
| `night-in-the-village` | [Night in the Village](GAME_DESIGNS_PARTY.md#night-in-the-village) | Party | 5–10 |
| `secret-word-teams` | [Secret Word Teams](GAME_DESIGNS_WORD.md#secret-word-teams) | Word | 4–10 |
| `funny-answers` | [Funny Answers](GAME_DESIGNS_PARTY.md#funny-answers) | Party | 3–8 |
| `railway-routes` | [Railway Routes](GAME_DESIGNS_BOARD.md#railway-routes) | Board | 2–5 |
| `where-in-india` | [Where in India?](GAME_DESIGNS_PARTY.md#where-in-india) | Party | 2–8 |
