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
- **Open detail:** The product summary describes a 60-second round, while the
  shared defaults specify 20 seconds for most games. Resolve the Word Rush
  timer before implementation; do not silently choose between them.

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
