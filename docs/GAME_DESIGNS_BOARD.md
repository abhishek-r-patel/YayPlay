# YayPlay board-game designs

This document owns the detailed specifications for board games. The catalogue
status and shared contracts remain in [GAME_DESIGNS.md](GAME_DESIGNS.md).
Every board title is currently Coming Soon.

## Four in a Row

- **Objective:** Connect four discs in a horizontal, vertical or diagonal line.
- **Setup and play:** Two players take turns dropping a disc into one of seven
  columns on a 7-by-6 board. A move is valid only on the player's turn and in a
  column with space.
- **Screens:** The shared board shows both players' discs and whose turn it is;
  the player view offers seven column controls.
- **Scoring:** Winner receives `500`; other player receives `0`. A full board
  without a line is a draw.
- **End and edge cases:** Finish after a line or a full board. A future
  single-player mode may use a bot that chooses a valid column; bot behavior
  is not implemented.
- **Locked build plan (2026-12-29, planning only):** Strictly 2 human players.
  Host lobby settings: **Match series** (`Best of 1` default, `Best of 3`,
  `Best of 5`) and **Turn timer** (`Off` default, `30s`, `60s`). Render with a
  **Three.js 3D tabletop scene** (Walnut Dark / Sunlit Light) plus a physical
  CSS-3D fallback if WebGL fails. Use a generic game-module adapter and record
  completed matches in room standings / Hall of Fame via a new reviewed
  settlement migration.

## Dots and Boxes

- **Objective:** Claim more boxes by drawing connecting lines.
- **Setup and play:** Play one continuous board. Players alternate valid lines
  between neighboring dots. A line may be drawn once. Completing a box awards
  it to the player who drew the line and lets that player move again; otherwise
  the turn passes.
- **Screens:** The shared board shows claimed boxes, player tallies and the
  current turn; the player view accepts a line only on that player's turn.
- **Scoring:** Final score is the number of boxes owned.
- **End and edge cases:** Finish when no lines remain; settle the board once.
- **Locked build plan (2026-12-30, planning only):** 2–4 players; grid size
  `3×3`, `4×4 (default)`, or `5×5` boxes; Turn timer `Off (default) / 30s / 60s`
  with timeout auto-drawing a random remaining edge; completing a box grants
  another turn; final score = boxes owned.

## Noughts and Crosses

- **Objective:** Make a line of three on a 3-by-3 board.
- **Setup and play:** Two players take turns claiming empty cells. Check rows,
  columns and diagonals after each move.
- **Screens:** The shared 3-by-3 board shows both marks and the current turn;
  players may claim a cell only when it is their turn.
- **Scoring:** Win: `1`; draw: `1` for each player; loss: `0`.
- **End and edge cases:** Finish when a player makes three in a row or the
  board is full. In Best of 3 / Best of 5 series, keep the winning line and
  board visible for a 4-second countdown pause (`roundPauseUntil`, driven by
  `advanceClock`) with confetti/banner animations before clearing for the next
  round and alternating the starter. Reject moves during the pause.
- **Locked build plan (2026-12-29, planning only):** Strictly 2 human players.
  Host lobby settings: **Match series** (`Best of 1` default, `Best of 3`,
  `Best of 5`) and **Turn timer** (`Off` default, `30s`, `60s`). Render with a
  **Three.js 3D tabletop scene** (Walnut Dark / Sunlit Light) plus a physical
  CSS-3D fallback if WebGL fails. Use a generic game-module adapter and record
  completed matches in room standings / Hall of Fame via a new reviewed
  settlement migration.

## Snakes and Ladders

- **Objective:** Reach square 100 before the other players.
- **Setup and play:** On a 10-by-10 board, players take turns rolling one die.
  A ladder moves a token up and a snake moves it down. An overshooting roll
  leaves the token in place; the finish requires an exact roll.
- **Screens:** The shared board shows tokens, the last die result (a real
  3D pipped die that tumbles and lands with the rolled face up, plus a TV roll
  badge) and whose turn it is; the player view offers a Roll control on that
  player's turn. A `2D board` / `3D board` toggle renders an SVG overlay of
  curved snakes and wooden ladders in 2D fallback mode.
- **Scoring:** Winner: `1`; all other players: `0`.
- **End and edge cases:** Exact-100 finish (overshooting rolls stay put).
  For **2 players**, finish immediately when 1 player reaches 100. For **3+
  players**, record `finishedOrder`, skip finished players on subsequent turns
  and timer skips, and continue until only 1 unfinished player remains.
- **Locked build plan (2026-12-29, planning only):** 2–6 players. Host lobby
  settings: **Board preset** (curated **Classic 10×10** default plus additional
  preset boards — no loops or overlapping endpoints) and **Turn timer** (`Off`
  default, `30s`, `60s`). Exact-100 finish (overshooting rolls stay put).
  Render with a **Three.js 3D tabletop scene** (Walnut Dark / Sunlit Light) plus
  a physical CSS-3D fallback if WebGL fails. Record completed matches in room
  standings / Hall of Fame via a new reviewed settlement migration.

## Battleships

- **Objective:** Sink opponents' fleets and be the last fleet afloat.
- **Setup and play:** Each player has a private 7-by-7 grid (49 cells) and
  places a fleet, manually or with a random horizontal/vertical placement
  that does not overlap. Start when all players are ready. On a turn, fire at
  an opponent's untried cell. A hit is marked separately from a miss; announce
  a ship when all of its cells are hit. Skip players with no ships remaining.
- **Screens:** The shared display shows readiness and battle progress without
  revealing hidden fleets; each player places and views their own fleet on a
  private grid.
- **Scoring:** Winner receives `100`. Other players' points depend on what
  remains of their fleet.
- **Content:** Four fleet definitions are planned.
- **Open detail:** The non-winner scoring formula and exact fleet layouts are
  not specified here; decide them before implementation.
- **End and edge cases:** Finish when one fleet remains. Reject repeated
  shots and out-of-turn actions.
- **Locked build plan (2026-12-30, planning only):** 2–6 players on a **7×7
  grid** with **4 preset fleets** (`3-ship Fast [3,2,2]`, `4-ship Classic
  [4,3,2,2] (default)`, `5-ship Heavy [4,3,3,2,2]`, `4-ship Asymmetric
  [5,3,2,1]`). Manual or random horizontal/vertical placement. **Extra shot
  (bonus turn) on every Hit**. Winner receives `100`; non-winners score
  `remaining intact ship cells × 10`. Turn timer `Off (default) / 30s / 60s`.

## Ludo Blitz

- **Objective:** Move all of your tokens around the board and into the home
  triangle before your opponents.
- **Setup and play:** 2–4 players take turns rolling a single die. Roll a **6**
  to move a token out of the yard. Gain an extra turn on rolling a **6**,
  capturing an opponent's token, or bringing a token home. **Three consecutive
  6s** forfeit the turn. Star tiles and home-colored columns are **safe** (no
  captures). Same-color tokens **cannot form blocking towers**. Entering home
  requires an **exact roll**.
- **Screens:** The shared display shows the cross-shaped board, safe tiles,
  all tokens with color-blind shapes/symbols, the last die result and whose
  turn it is. Player phones offer a **Roll** button and clear per-token move
  choices when more than one legal move exists.
- **Scoring:** In **First to finish** mode, 1st player to bring all tokens
  home wins (`1`; others `0`). In **Full podium** mode, play continues until
  one player remains and assigns position points (`N - rank`).
- **End and edge cases:** Reject out-of-turn rolls, invalid token picks and
  overshooting home moves. If no token has a legal move, auto-pass the turn.
  On timeout or disconnect, auto-skip the turn while preserving the seat; a
  voluntary leave is treated as DQ and assigned the lowest open rank.
- **Locked build plan (2026-12-29, planning only):** Host lobby settings:
  **Mode** (`Blitz — 2 tokens` default, `Classic — 4 tokens`), **Finish**
  (`First to finish` default, `Full podium`), and **Turn timer** (`Off`
  default, `30s`, `60s`). Render with a **Three.js 3D tabletop scene** (Walnut
  Dark / Sunlit Light, color-blind shapes/symbols) plus a physical CSS-3D
  fallback if WebGL fails. Use the generic game-module adapter and include
  completed matches in room standings / Hall of Fame via the planned reviewed
  settlement migration.
