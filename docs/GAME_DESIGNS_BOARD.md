# Board games

This document describes board games registered in the app. The [catalogue and shared rules](GAME_DESIGNS.md) define availability and platform behavior. Player ranges and settings below match `src/games/registry.ts`; built-game rules are verified against each game's logic and views.

## Four in a Row

**Goal and players.** Connect four of your discs in one horizontal, vertical or diagonal line. Exactly 2 players.

**Setup and turn flow.** The game starts with an empty 7-column by 6-row board. Players alternate turns, dropping one disc into a column that is not full. In a series, a won board clears immediately for the next round; first to the required majority wins the match. A full board with no line is a draw.

**Screens.** The shared host/TV board shows the falling discs, winning line, active player, round and match wins. The 2D version is a flat 7×6 board. The phone shows the live board; each column is one large button, and full columns are disabled.

**Scoring and placement.** In Best of 1, a win gives 500 points and a draw gives both players first place with 0 points. In Best of 3/5, placement follows the match winner; points are the number of boards won (not 500 per round). A drawn board adds no win.

**Settings.** Match series: Best of 1 (default), 3 or 5. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped and the other player gets the next turn. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped the same way, even with the timer off.

**Content.** One 7×6 board; no prompt deck.

**Status and limits.** Playable. **Built difference:** series score records round wins (and resets the board immediately), rather than awarding 500 points per round as the old short design suggested. A single-board draw is a tied first place.

## Dots and Boxes

**Goal and players.** Claim more boxes than the other players by drawing their fourth edge. 2–4 players.

**Setup and turn flow.** Choose a square grid of boxes, then players take turns drawing one unclaimed horizontal or vertical edge. A completed box belongs to the player who drew its last edge and grants another turn. If no box is completed, play moves to the next player. The game ends when every box is claimed.

**Screens.** The shared board shows the grid, colored edges, box owners, box totals and active player. Each phone shows the same compact tappable grid, highlights claimed ownership, and shows that player's box count.

**Scoring and placement.** One point per box owned; the final box counts are the points. Highest box count wins; equal counts share a placement. Points equal the box count.

**Settings.** Grid: 3×3, 4×4 (default) or 5×5 boxes. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** At the selected turn deadline, the game draws a random still-open edge for the active player; boxes completed by that edge count for them and may earn another turn. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games) gets the same random edge, even with the timer off.

**Content.** Procedural grid and edges; no external content deck.

**Status and limits.** Playable. Timeout behavior is random-edge placement, as specified in the accepted design. A disconnected player is never eliminated.

## Noughts and Crosses

**Goal and players.** Make a row, column or diagonal of three marks. Exactly 2 players.

**Setup and turn flow.** X and O alternate claiming empty cells on a 3×3 grid. A round ends when someone makes three in a row or the board fills. For a multi-round series, the winning line or draw stays visible for four seconds, then the board clears and the starting player alternates. A move during that pause is rejected.

**Screens.** The host/TV shows the 3D tiles and X/O marks, round score, current player and a winning-line highlight; the 2D version is a flat grid. The phone shows a labeled 3×3 set of buttons and the same four-second round pause.

**Scoring and placement.** In Best of 1, the winner gets 1 point; a drawn game gives each player 1 point and a shared first place. In Best of 3/5, match placement follows who reaches the required majority and points are round wins.

**Settings.** Match series: Best of 1 (default), 3 or 5. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn passes to the other player. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn passes the same way, even with the timer off.

**Content.** One 3×3 board; no prompt deck.

**Status and limits.** Playable. This matches the planned series, timer and draw scoring. Physical-device and hosted multi-device acceptance remain separate release checks.

## Snakes and Ladders

**Goal and players.** Race from square 1 to square 100. 2–6 players.

**Setup and turn flow.** Each player starts on square 1. On your turn roll one six-sided die and move forward. Landing on a ladder climbs to its top; landing on a snake slides to its tail. You need an exact roll to reach 100; an overshoot leaves you in place. With 2 players the first to 100 ends the game. With 3–6, record finish order and keep playing until only one player has not finished.

**Screens.** The host/TV shows a 10×10 board, tokens, preset snakes and ladders, last roll, standings and a 3D die. The 2D version is a flat board with the same snakes and ladders. The phone shows that flat board, the player's square, how far is left, the die and the Roll button.

**Scoring and placement.** Finish order determines placement. In a multi-player race, players not yet at 100 are ordered by current square. Only the winner receives 1 point; others receive 0.

**Settings.** Board preset: Classic 10×10 (default), Turbo Climbers or Snake Gauntlet. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped. Finished players are skipped on later turns. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped even with the timer off.

**Content.** Three built-in board presets, each with fixed ladder and snake start/end squares. They are data in `src/games/snakes-and-ladders/logic.ts`, not a downloadable prompt pack.

**Status and limits.** Playable. Exact-roll finish and 2-player versus 3–6-player end conditions are implemented. Disconnecting does not change the ranking.

## Battleships

**Goal and players.** Sink the other fleets and be the last fleet with any unhit ship cells. 2–6 players.

**Setup and turn flow.** Every player first places a private fleet on their own 7×7 grid: choose a direction and tap a starting square for each ship, or press **Place randomly**, then **Lock in fleet**. Ships may touch but not overlap. After 60 seconds, any fleet not locked in is placed at random (an unsent draft is discarded). Players then take turns choosing an active opponent and a square they have not fired at. A hit leaves the shooter in control for another shot; a miss passes to the next active player. A fleet is eliminated when all of its ship cells have been hit. Play ends with one survivor.

**Screens.** The shared host/TV board shows each fleet's remaining and total ship cells and all public hits/misses, never unhit ship positions. A player's phone shows the placing grid first, then a target grid for an opponent plus a private miniature of their own fleet and incoming shots. The shared board shows who is ready while fleets are placed.

**Scoring and placement.** The winner earns 100 points. Each other player earns 10 points per unhit ship cell remaining. Players are ranked by remaining intact ship cells; equal counts share a placement.

**Settings.** Fleet preset: Fast `[3,2,2]`, Classic `[4,3,2,2]` (default), Heavy `[4,3,3,2,2]` or Asymmetric `[5,3,2,1]`. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn passes to the next non-eliminated player. For an [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games), the host places their fleet at random while placing, or passes their turn in battle.

**Content.** Four fleet-size lists. The lists specify ship lengths, not hand-authored fleet layouts.

**Status and limits.** Playable. Manual placement is built, tested and on `beta`; it has not been played on real devices. The public board deliberately hides intact ship locations.

## Ludo Blitz

**Goal and players.** Move every token from the yard around the track and into its home lane. 2–4 players.

**Setup and turn flow.** The default Blitz mode gives each player two tokens; Classic gives four. Roll a six to bring a token out of the yard. Select one legal token to move. Rolling a six, capturing an opponent or reaching home grants another turn, unless all your tokens are home. Three consecutive sixes forfeit the turn. Star tiles and home lanes are safe. A token must reach home on an exact roll. First-to-finish ends when a player gets every token home; Full podium continues until one non-finished, non-quit player remains.

**Screens.** The host/TV shows a 3D cross-shaped board, colored pieces, distinct seat shapes, turn and roll, home counts and notices. The 2D version is a flat board with the yards, track, safe stars, home columns and every token. The phone shows that flat board, the die and the Roll button; after a roll, one button per token appears, enabled only for legal moves.

**Scoring and placement.** First-to-finish awards 1 point to the winner and 0 to others. Full podium awards `player count − rank` points; voluntary leavers are disqualified and receive 0. Finished players rank by finish order; remaining players are ordered by total token progress, then disqualified players.

**Settings.** Mode: Blitz (2 tokens, default) or Classic (4). Finish: First to finish (default) or Full podium. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped. A voluntary `Leave match` action disqualifies the player; a temporary disconnect alone does not. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped, even with the timer off. If everyone but one player finishes or leaves, the game ends.

**Content.** One fixed 52-square outer route, four home lanes and safe-square map; no random prompt content.

**Status and limits.** Playable. **Built difference:** First-to-finish points are 1/0 and Full podium uses `N − rank`, as the logic implements; these are not normalized to the points of other games. There is no bot opponent, and a disconnected player is not eliminated.
