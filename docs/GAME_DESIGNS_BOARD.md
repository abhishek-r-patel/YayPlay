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

## Noughts and Crosses

- **Objective:** Make a line of three on a 3-by-3 board.
- **Setup and play:** Two players take turns claiming empty cells. Check rows,
  columns and diagonals after each move.
- **Screens:** The shared 3-by-3 board shows both marks and the current turn;
  players may claim a cell only when it is their turn.
- **Scoring:** Win: `1`; draw: `1` for each player; loss: `0`.
- **End and edge cases:** Finish when a player makes three in a row or the
  board is full.

## Snakes and Ladders

- **Objective:** Reach square 100 before the other players.
- **Setup and play:** On a 10-by-10 board, players take turns rolling one die.
  A ladder moves a token up and a snake moves it down. An overshooting roll
  leaves the token in place; the finish requires an exact roll.
- **Screens:** The shared board shows tokens, the last die result and whose
  turn it is; the player view offers a Roll control on that player's turn.
- **Scoring:** Winner: `1`; all other players: `0`.
- **End and edge cases:** Finish when the first player lands exactly on 100.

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
