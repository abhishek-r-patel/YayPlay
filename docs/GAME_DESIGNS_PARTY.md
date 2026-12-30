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
- **Locked settings (2026-12-30):** 5 rounds default (`3 / 5 / 7 / 10`), `45s`
  write / `30s` vote; reject exact duplicate of the real answer; cannot vote
  own fib; `+10` truth vote, `+10` per vote attracted by your fib.

## Bomb Pass

- **Objective:** Do not hold the ticking bomb when its hidden fuse runs out.
- **Setup and play:** 2–8 players. A bomb with a hidden random fuse starts on
  one alive player. That player completes a quick **3-tap defuse combo** on
  their phone to unlock **Pass**, then taps any other alive player to throw
  the bomb. When the fuse hits `0`, the holder is eliminated and a new bomb
  starts on a survivor until one player remains.
- **Scoring:** Last survivor wins (`1`; elimination order sets placements).

## Hot Potato Meteor

- **Objective:** Fling the glowing meteor left or right before it explodes.
- **Setup and play:** 2–8 players arranged in a ring. The meteor orbits with
  escalating heat/speed and a hidden fuse. The holder solves a quick **3-choice
  mini-prompt** (fast arithmetic / odd-one-out) to fling the meteor left or
  right to an adjacent alive player. When the fuse expires, the holder is
  eliminated until one survivor remains.
- **Scoring:** Last survivor wins (`1`; elimination order sets placements).

## Locked 7-game settings note (2026-12-30)

- **Colour Clash:** 5 rounds default (`3 / 5 / 7 / 10`), `15s`/round
  (`10 / 15 / 20s`); color-blind shapes (`● ◆ ■ ▲`) escalating to 6 colors in
  rounds 4+; kids mode removes `-25` penalty.
- **Simon Says:** 5 rounds default (`3 / 5 / 7 / 10`), starting at 3 pads
  growing by +1/round; `0.8s`/pad playback; `10` pts per correct opening-run
  pad; all players complete all rounds.
- **Quiz Show:** 3 starter packs × 12 questions (36 total: General, Pop Culture
  & Tech, Science & Geography) with `kidSafe` flags; host picks pack or Mixed;
  5 rounds default, `20s`/question.

## Pass the Poison

- **Objective:** Outlast every other player by bluffing with covered cups and
  avoiding the poisoned cup.
- **Setup and play (locked 2026-12-30, planning only):** 2–8 players start with
  **3 lives** each. Each round, the dealer/holder secretly knows which covered
  cup contains the **poison** and chooses **Pass** or **Keep**; the target
  player then chooses **Accept (drink)** or **Swap / Reject**. Whoever ends up
  drinking the poison loses **1 life**. When a player hits 0 lives they are
  eliminated.
- **Screens:** Shared 3D tabletop shows the covered cups, players' remaining
  lives, and reveal drama (shake + poison splash on hit, confetti on win).
  Private phone view secretly reveals the cup contents only to the
  dealer/holder during their turn.
- **Scoring:** Last survivor wins (`1`; elimination order sets placements).
