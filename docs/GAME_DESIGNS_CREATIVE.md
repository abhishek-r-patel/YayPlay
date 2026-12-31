# Creative games

This document describes the Creative games listed in the app registry. The [catalogue and shared rules](GAME_DESIGNS.md) define shared room behavior. Neither Creative game is built yet. Points marked *(assumption)* were proposed during planning and not chosen by the owner; everything else was decided on 2026-12-31. Build order and shared platform work are in the [implementation plan](IMPLEMENTATION_PLAN.md#plan-for-the-six-remaining-games).

## Doodle Dash

**Goal and players.** One player draws a word and the others guess it by typing. 3–8 players, about 15 minutes.

**Setup and round flow.** Players take turns as the artist. Each player draws 1, 2 or 3 times. *(assumption)* The artist has 10 seconds to pick one of three words, or one is picked for them. The turn ends when the time runs out or everyone has guessed.

*(assumption)* Guessing ignores capitals, spaces and punctuation and otherwise needs the exact word. Wrong guesses appear on the shared screen unless Kids mode is on. The masked word shows its length and reveals one letter at half time. The artist cannot guess; a correct guesser cannot score twice.

**Screens.** Shared display: the drawing, the masked word, the timer and who has guessed. Artist's phone: a drawing pad with *(assumption)* 6 colours, 3 line widths, undo and clear. Other phones: the drawing and a guess box.

**Scoring and placement.** A correct guess scores `100 × time left ÷ turn time`, never less than 20. The artist gets the average of the guessers' points. *(assumption)* The average covers everyone who could guess, counting 0 for those who did not, so clear drawings pay more. Highest total wins; equal totals share rank.

**Settings.** Turns per player 1/2/3 (default 1); turn time 60/80/100 seconds (default 80). *(assumption)* Optional Kids mode uses only words marked safe.

**Timeouts and disconnects.** If nobody guesses, the word is revealed and the artist scores 0. *(assumption)* If the artist is disconnected for 15 seconds, the word is revealed, the artist scores 0 and play moves on. Players who have already guessed keep their points.

**Content.** 300 English words with a kid-safe mark *(recommended count, recorded as the plan)*, shared with Shape & Guess. An 8-player match with 3 turns each uses up to 72.

**Technical note.** The drawing cannot travel in the normal game state: it would pass the 8 KiB message limit. The artist's phone sends small batches of new lines, at most 2 per second, and the host relays them. A screen that joins or refreshes gets the drawing again in pieces. An estimate for one 80-second turn with about 10 listeners is 2,000 Realtime messages, or about 17,000 for an 8-turn match, within the free 2 million a month.

**Status and limits.** Coming Soon; designed, not built.

## Shape & Guess

This replaces the "3D Pictionary" entry. Pictionary is a commercial game name. The registry still says `3d-pictionary` until the game is built.

**Goal and players.** The artist builds the word from simple 3D shapes and the others guess. *(assumption)* 3–8 players, about 15 minutes.

**Setup and round flow.** Same turns, word choice, guessing and end rules as Doodle Dash. The artist adds shapes to a grid and chooses their size and colour. *(assumption)* Cube, ball, cylinder, cone, pyramid, ring and flat plate; an 8×8×8 grid; 3 sizes; 8 colours; at most 40 shapes; undo and delete. No free rotating or stretching.

**Screens.** Shared display: the sculpture slowly turning, the masked word, the timer and who has guessed. Artist's phone: the grid, shape picker and a button to turn the view. Other phones: a small view and a guess box. *(assumption)* A device without 3D support gets a simple 2D view.

**Scoring and placement.** Same as Doodle Dash.

**Settings.** Turns per player 1/2/3 (default 1); turn time 60/80/100 seconds *(assumption: default 100, because building takes longer than drawing)*. Optional Kids mode as above.

**Timeouts and disconnects.** Same as Doodle Dash.

**Content.** The Doodle Dash word list. *(assumption)* Words too hard to build may be marked "drawing only".

**Status and limits.** Coming Soon; designed, not built.
