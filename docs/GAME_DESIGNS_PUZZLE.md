# Puzzle games

This document describes the Puzzle games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) define common room behavior.

## Memory Match

**Goal and players.** Find every matching pair on your own board, finishing quickly and with few moves. 1–6 players; the game can be played solo.

**Setup and round flow.** The host selects a deck, board size and time limit. The game independently shuffles the same selected symbols into each player's private board. Flip two cards at a time. A matching pair stays found; unmatched cards remain visible until the next flip replaces them. Continue until every player finishes or the shared timer expires. There is one round.

**Screens.** The host/shared display shows each player's pairs found, moves, completion status and score; it does not show their card layout. Each phone privately shows that player's board, revealing symbols only for matched or currently face-up cards. The completion state identifies how many pairs were found.

**Scoring and placement.** Before any pair is found, the score is zero. Otherwise the score is `100 × pairsFound + 500` if all pairs were found, plus `max(0, 100 − movesTaken)`. The board clears immediately when the last pair is found. Higher score ranks higher; ties share a rank. A solo game has no opponent to rank against.

**Settings.** Deck: Animals (default) or Shapes & Icons. Board: 12 cards / 6 pairs or 16 cards / 8 pairs (default). Time limit: 60/90/120/180 seconds (default 120). There is no Kids mode setting; all symbols in both decks are marked kid-safe.

**Timeouts and disconnects.** At the shared deadline, the game finishes with each player's current score; unfinished boards keep their current progress and score. A disconnected player's board remains part of the match, but the timer ends the game even if that player never returns. There is no separate per-turn timer.

**Content.** Two decks with eight pairs each. Animals: fox, owl, cat, dog, frog, panda, lion and whale. Shapes & Icons: star, heart, diamond, apple, pizza, sun, moon and leaf. A 12-card board uses the first six symbols in its selected deck; 16 cards uses all eight. Each symbol appears twice on a board.

**Status and limits.** Playable. **Built difference:** older plans said the shared display showed every player's board; the built game keeps card faces private and shows progress only. The host can start with one player; the registry supports solo even though general shared-room guidance often describes multiplayer games.
