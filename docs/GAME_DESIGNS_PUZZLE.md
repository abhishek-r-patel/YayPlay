# YayPlay puzzle-game designs

This document owns the detailed specifications for puzzle games. The catalogue
status and shared contracts remain in [GAME_DESIGNS.md](GAME_DESIGNS.md).
Every puzzle title is currently Coming Soon.

## Memory Match

- **Objective:** Clear a personal matching-pairs board efficiently.
- **Setup and play:** Each player receives the same shuffled 16-card board
  containing eight pairs. Players flip two cards at a time; matched pairs stay
  visible. The game is one round with a 120-second default.
- **Screens:** The shared display shows each player's pairs, moves and
  completion state; each player flips cards on their own board.
- **Scoring:** `100 × pairsFound`, plus `500` if all eight pairs are found,
  plus `max(0, 100 - movesTaken)`.
- **Content:** Two symbol decks, each marked for kids-mode filtering.
- **End and edge cases:** End when time expires or all players finish. Keep
  each player's latest progress; fewer moves increase the score.
