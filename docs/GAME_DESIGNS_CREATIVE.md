# YayPlay creative-game designs

This document owns the detailed specifications for creative games. The
catalogue status and shared contracts remain in
[GAME_DESIGNS.md](GAME_DESIGNS.md). Every creative title is currently Coming
Soon.

## Doodle Dash

- **Objective:** Draw a word for the group to guess.
- **Setup and play:** Choose a word and a drawer; rotate the drawer each round.
  The drawer uses a phone drawing pad while other players submit guesses.
  The drawer cannot guess their own drawing. Repeated guesses are ignored,
  and a correct guesser cannot score again that round.
- **Screens:** The shared display shows the drawing, a masked word and correct
  guess progress. The drawer gets drawing color/thickness controls; everyone
  else gets a guess field.
- **Scoring:** A correct guess scores
  `clamp(roundSeconds - secondsTaken, 20, 100)`. A wrong guess scores `0`.
  The drawer receives `50` for each player who guesses correctly.
- **Content:** 30 drawing words with kids-safe markers.
- **End and edge cases:** An empty guess is rejected. If nobody guesses, reveal
  that the drawer stumped the group and award the drawer zero.
