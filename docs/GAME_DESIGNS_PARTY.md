# YayPlay party-game designs

This document owns the detailed specifications for party games. The catalogue
status and shared contracts remain in [GAME_DESIGNS.md](GAME_DESIGNS.md).
Every party title is currently Coming Soon.

## Quiz Show

- **Objective:** Answer four-option trivia questions correctly and quickly.
- **Setup and play:** Select one question per round from a pack. Each player
  submits one answer; a second answer in the same round is ignored.
- **Screens:** The shared display shows the question, four options, countdown
  and answer progress; each player gets four large answer buttons.
- **Scoring:** Correct answer: `100 + max(0, roundSeconds - secondsTaken)`.
  Incorrect or unanswered: `0`.
- **Content:** 24 questions across three packs; each question has four answers
  and a correct option.
- **End and edge cases:** Settle even if nobody answers. Spectators are never
  asked or scored. Unanswered players receive zero for the round.

## Colour Clash

- **Objective:** Tap the colour of the ink, ignoring the colour word.
- **Setup and play:** Generate a mismatched colour word and ink for each
  round. Each player gets one tap; the first tap is final and taps are accepted
  only during the question phase.
- **Screens:** The shared display shows the word in its mismatched ink and a
  countdown; each player chooses one of four named colour tiles.
- **Scoring:** Correct: `max(25, 100 - 3 × secondsTaken)`. Wrong: `-25`
  (`0` in kids mode). No tap: `0`.
- **End and edge cases:** Generate all round prompts before play so every
  display agrees. Ignore later taps from a player in the same round.

## Simon Says

- **Objective:** Repeat a growing sequence of pad presses.
- **Setup and play:** Generate a pattern that grows by one pad each round.
  Players may tap only after the display finishes playing the sequence.
- **Screens:** The shared display lights the pads during playback. Player
  controls stay locked until playback ends, then accept the sequence.
- **Scoring:** Score `10` per correct pad in the opening run of the submitted
  sequence. A fully correct sequence is marked correct.
- **End and edge cases:** A player who submits nothing scores zero. Include
  playback time (`0.8 seconds per pad`) in the display countdown so it does
  not reduce the response time.

## Fib Finder

- **Objective:** Identify the true answer and write a convincing false one.
- **Setup and play:** Use three phases: each player writes one fib, the game
  shuffles the fibs with the real answer, then eligible players vote. A player
  cannot vote for their own fib.
- **Screens:** The shared display shows the question and writing/voting
  progress; player screens first collect a fib and then show the shuffled
  choices for voting.
- **Scoring:** Voting for the true answer scores `10`. Each fib scores `10`
  for every vote it attracts. Missing fibs, ties and unvoted fibs earn no
  fib points.
- **Content:** 20 questions, each paired with its hidden true answer.
