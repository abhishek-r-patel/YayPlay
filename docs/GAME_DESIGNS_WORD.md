# YayPlay word-game designs

This document owns the detailed specifications for word games. The catalogue
status and shared contracts remain in [GAME_DESIGNS.md](GAME_DESIGNS.md).
Every word title is currently Coming Soon.

## Word Rush

- **Objective:** Write valid answers that no other player submits.
- **Setup and play:** Each round gives a category and starting letter. Players
  may submit multiple words; each must fit the category and start with that
  letter. Compare answers after trimming whitespace and converting to
  lowercase.
- **Screens:** The shared display shows the category, letter, countdown and
  answer progress; players submit words from a text field.
- **Scoring:** Each answer no one else gave scores `100`; a duplicated answer
  scores `0` for everyone who gave it. No answer scores `0`.
- **Content:** 16 category-and-letter prompts.
- **Locked timer & scoring (2026-12-30):** **60-second default** (adjustable
  `30 / 45 / 60 / 90s`). Players may submit multiple words per round; trimmed,
  lowercase exact duplicates score `0` for everyone who submitted them, and
  each unique valid word scores `100`. Includes 16 starter prompts with
  `kidSafe` flags.

## Category Crunch

- **Objective:** Give a valid answer in a category that no one else chooses.
- **Setup and play:** Each round supplies a category and letter. Each player
  submits one answer; later submissions in that round are ignored. Compare
  answers after trimming and converting to lowercase.
- **Screens:** The shared display shows the letter, category, countdown and
  answer progress; each player submits one text answer.
- **Scoring:** A unique answer scores `10`; an answer shared with anyone scores
  `0` for all players who gave it.
- **Content:** 32 category-and-letter prompts.
- **Locked build plan (2026-12-30, planning only):** 5 rounds default
  (`3 / 5 / 7 / 10`), `20s`/round (`15 / 20 / 30s`), 32 starter prompts with
  `kidSafe` flags, 1 answer per player, unique `+10` / duplicate `0`.
