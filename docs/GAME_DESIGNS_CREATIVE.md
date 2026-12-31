# Creative games

This document describes the Creative games listed in the app registry. The [catalogue and shared rules](GAME_DESIGNS.md) define shared room behavior. None of the Creative games is implemented yet; the playable-game details below are approved design notes, not live behavior.

## Doodle Dash

**Goal and players.** Draw a word while the other players guess it. The registry lists 3–8 players and an estimated 15 minutes; those values are design targets, not validated against a playable game.

**Setup and round flow.** The design calls for selecting a word and drawer each round, then rotating the drawer. The drawer draws on a phone while the others enter guesses. Repeated guesses are ignored; a correct guesser cannot score again that round; the drawer cannot guess their own drawing. Round count, word selection, and timer duration are not specified.

**Screens.** Planned shared display: drawing, masked word and correct-guess progress. Planned phone: drawing pad with color/thickness controls for the drawer, guess field for others. No screens are implemented.

**Scoring and placement.** A correct guess is described as scoring `clamp(roundSeconds − secondsTaken, 20, 100)`. The drawer receives 50 per player who guesses correctly. Wrong and empty guesses score zero or are rejected. Match totals, ties and placement order are not specified; the design's per-round score formula needs a decision about time scale and how the clamp is applied before implementation.

**Settings.** No registry settings exist. Number of rounds, duration, word categories and any Kids mode are undecided.

**Timeouts and disconnects.** An empty guess is rejected. If no one guesses, the design says reveal the word and award the drawer zero. Exact deadline behavior, disconnect handling and late-answer rules are not specified.

**Content.** The design calls for 30 drawing words with kid-safe markers. The word list is not implemented.

**Status and limits.** Coming Soon. The rules above are a design plan only; there is no playable loop, content file, scoring implementation or settings control.

## 3D Pictionary

**Goal and players.** The registry description says “Make a masterpiece together.” Player count is TBD; no objective beyond that short concept is approved.

**Setup and round flow.** Not specified and not implemented.

**Screens.** No host or phone game screens exist.

**Scoring and placement.** Not specified.

**Settings.** None registered.

**Timeouts and disconnects.** Not specified.

**Content.** No prompt set or 3D object set is defined.

**Status and limits.** Coming Soon. Do not infer mechanics from the name or treat Doodle Dash rules as its specification.
