# Creative games

This document describes the Creative games listed in the app registry. The [catalogue and shared rules](GAME_DESIGNS.md) define shared room behavior. Both games are built and share one set of rules for turns, words, guessing and scoring (the code is in [guessing](../src/games/guessing/logic.ts)); they differ in how the artist shows the word. Build history is in the [implementation plan](IMPLEMENTATION_PLAN.md#plan-for-the-remaining-games).

## Doodle Dash

**Goal and players.** One player draws a word and the others guess it by typing. 3–8 players, about 15 minutes.

**Setup and round flow.** Players take turns as the artist, in seat order. Each player draws 1, 2 or 3 times.

1. The artist picks one of three words within 10 seconds, or one is picked for them.
2. The artist draws while everyone else types guesses. A word never comes up twice in one match.
3. Halfway through, one letter of the masked word is revealed.
4. The turn ends when the time runs out or every connected guesser has the word. The word is shown for 6 seconds, then the next artist starts.

Guessing ignores capitals, spaces and punctuation and otherwise needs the exact word. A guess one letter off (one letter changed, missing or extra) tells only that player "Very close!". The artist cannot guess, and a correct guesser cannot score twice.

**Screens.** Shared display: the drawing, the masked word, the timer, the last 3 wrong guesses and who has guessed. Near misses and guesses that contain the word are never shown, and Kids mode shows no guesses at all. Artist's phone: the word, a drawing pad with 6 colours, 3 line widths, undo, clear and an "ink left" meter. Other phones: the drawing, the masked word and a guess box.

**Scoring and placement.** A correct guess scores `100 × time left ÷ turn time`, never less than 20. The artist gets the average over everyone who could guess, counting 0 for those who did not, so clear drawings pay more. Highest total wins; equal totals share rank.

**Settings.** Turns per player 1/2/3 (default 1); turn time 60/80/100 seconds (default 80); optional Kids mode, which uses only words marked safe.

**Timeouts and disconnects.** If nobody guesses, the word is revealed and the artist scores 0. If the artist is disconnected for 15 seconds, the word is revealed, the artist scores 0 and play moves on; players who have already guessed keep their points. An artist who is disconnected when their turn comes up is skipped. The host can press **Skip** to end an away artist's turn at once. Reconnecting does not add the skipped turn back.

**Content.** 300 English words with a kid-safe mark, in [words.ts](../src/games/guessing/words.ts), shared with Shape & Guess. An 8-player match with 3 turns each uses up to 72.

**How the drawing travels.** The picture is stored in the game state on a 256×192 grid, so a screen that joins or refreshes gets all of it at once. To stay under the 8 KiB message limit, one drawing holds a limited amount of "ink": 1,500 points, with each new line costing 4 more. When the ink runs out the pad stops adding lines; undo or clear frees it again. The artist's phone shows lines at once and sends them in batches, at most 2 a second. The code is in [drawing.ts](../src/games/doodle-dash/drawing.ts); see also [stream actions](REALTIME_AND_DB.md#message-limits-and-failures). An estimate for one 80-second turn with about 10 listeners is under 2,000 Realtime messages, within the free 2 million a month.

**Status and limits.** Playable; built locally with unit tests. Not yet on beta, the v20 migration is not applied to testdb, and it has not been played on real devices. "No letters or numbers" is a house rule the game cannot check. A batch lost on a weak connection leaves a gap on other screens.

## Shape & Guess

This replaced the planned "3D Pictionary" entry, because Pictionary is a commercial game name.

**Goal and players.** The artist builds the word from simple 3D shapes and the others guess. 3–8 players, about 15 minutes.

**Setup and round flow.** Same turns, word choice, guessing and end rules as Doodle Dash.

**Building.** The artist picks a shape, size and colour, sets a height, then taps a square on an 8×8 floor plan. The grid is 8 squares high.

- Shapes: cube, ball, cylinder, cone, pyramid, ring and flat plate; 3 sizes; 8 colours.
- One shape per square at each height; tapping a filled square replaces it. A dashed square has something lower down.
- At most 40 shapes. Erase, undo and clear are available. No free rotating or stretching.
- "Turn view" turns the artist's preview in eighth steps.

**Screens.** Shared display: the sculpture slowly turning, the masked word, the timer, recent wrong guesses and who has guessed. Artist's phone: the preview and the builder. Other phones: the sculpture and a guess box. A device without 3D support shows two flat views, from the front and from above.

**Scoring and placement.** Same as Doodle Dash.

**Settings.** Turns per player 1/2/3 (default 1); turn time 60/80/100 seconds (default 100, because building takes longer than drawing); optional Kids mode as above.

**Timeouts and disconnects.** Same as Doodle Dash. An artist who refreshes keeps the sculpture but loses the undo history.

**Content.** The same 300-word list as Doodle Dash. No words are held back as too hard to build; review this after real play.

**How the sculpture travels.** The artist's phone sends the whole sculpture (6 bytes a shape) as a [stream action](REALTIME_AND_DB.md#message-limits-and-failures), at most 2 a second, so a lost message is repaired by the next change. The code is in [shape-and-guess](../src/games/shape-and-guess/shapes.ts).

**Status and limits.** Playable; built locally with unit tests. Not yet on beta, the v21 migration is not applied to testdb, and it has not been played on real devices. The builder is taller than a small phone screen, so the artist scrolls between the preview and the shape picker. "No letters or numbers" is a house rule the game cannot check.
