# Party games

This document describes the party games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) define the common room behavior. Built-game settings and content are verified against the registry and logic.

## Quiz Show

**Goal and players.** Choose the correct answer to each four-option trivia question as quickly as possible. 2–8 players.

**Setup and round flow.** The host chooses a pack or Mixed, number of rounds and seconds per question. Each player can answer once. A question is revealed when all players answer or its timer expires; any player can advance from the reveal to the next question. The game ends after the available selected questions are used.

**Screens.** The shared board shows question, four options, countdown, answer progress, scores and the correct answer during reveal. Each phone is a four-button buzzer labeled A–D, with current score and question count.

**Scoring and placement.** A correct answer earns `100 + max(0, round seconds − whole seconds elapsed)`. Incorrect, missing or late answers earn 0. Total scores determine placement; equal totals share rank. A unique top score is the winner.

**Settings.** Pack: Mixed (default), General, Pop Culture & Tech, Science & Geography. Rounds: 3/5/7/10 (default 5). Time per question: 15/20/30 seconds (default 20). Kids mode uses only questions marked safe.

**Timeouts and disconnects.** The question settles at the timer; unanswered players get zero. A disconnected player does not block settlement. Reveal remains until any player advances it; there is no reveal timer.

**Content.** 300 four-choice questions: 100 in each of the three packs. Kid-safe counts are 81 General, 67 Pop Culture & Tech and 54 Science & Geography, so Mixed kids mode has 202 and every pack can fill a 10-round game. Questions are picked at random for each match; a later match can repeat them. They are bundled in the app, so someone inspecting browser developer tools can read the answers.

**Status and limits.** Playable. **Built difference:** the old design listed 24 questions; the built source contains 300.

## Colour Clash

**Goal and players.** Tap the ink color, ignoring the word printed in a different color. 2–8 players.

**Setup and round flow.** The game generates all prompts before starting. Each player submits one answer per round; the first is final. Rounds 1–3 offer four colors; from round 4 onward, all six are active. All answers settle when everyone responds or the round timer expires. Players advance to the next round from the reveal screen.

**Screens.** The shared host/TV shows the mismatched word and ink, prompt number, answer progress, scores and reveal. Each phone offers large named color buttons with distinct shapes.

**Scoring and placement.** Correct: `max(25, 100 − 3 × whole seconds elapsed)`. Wrong: −25 points, or 0 in Kids mode. No answer: 0. Placement ranks the underlying running totals; equal totals tie. Displayed placement points are clamped at zero even if the underlying total is negative.

**Settings.** Rounds 3/5/7/10 (default 5); seconds per round 10/15/20 (default 15); optional Kids mode removes the wrong-answer penalty.

**Timeouts and disconnects.** Timer expiry settles the round; unanswered players get zero. Disconnection does not pause the round. There is no turn-based disconnect rule.

**Content.** Randomly generated word/ink pairs. The available palette has six colors with labels and shapes; first three rounds use four, later rounds use six. There is no fixed question pack.

**Status and limits.** Playable. **Built difference:** prompts are generated rather than loaded from a fixed set, and six colors start in round 4 rather than being used from the first question.

## Simon Says

**Goal and players.** Watch the colored-pad sequence and reproduce as much of its beginning as possible. 2–8 players.

**Setup and round flow.** The first random sequence has three pads. Each round adds one pad. The host plays it back at 0.8 seconds per pad; then players enter a sequence on their phones and submit once. The round ends when all players submit or 15 seconds after playback begins. A player may enter up to two extra taps; only the correct starting run scores.

**Screens.** The host/TV lights the four pads in sequence and shows round, player scores and who has submitted. Phones have four named, shape-marked pad buttons, an entered-sequence preview, Clear and Submit. A reveal page lets a player start the next round.

**Scoring and placement.** 10 points for each consecutive correct pad from the beginning of the submitted sequence; a wrong tap ends the scored prefix. Total points determine placement; equal totals tie.

**Settings.** Number of rounds: 3/5/7/10 (default 5). No timer setting.

**Timeouts and disconnects.** Playback time is included in the 15-second response timer, so the effective entry time is 15 seconds after the sequence starts, not an extra 15 after playback. Missing submissions score zero. A disconnected player does not block the timer.

**Content.** A random four-pad sequence generated for each match, growing from length 3 by one each round; no prompt deck.

**Status and limits.** Playable. **Built difference:** sequence values are included in the public game state so the host screen can animate them; someone inspecting browser developer tools can read the sequence during play. They are not a secret answer channel.

## Fib Finder

**Goal and players.** Write a convincing false answer, then identify the real answer. 2–8 players.

**Setup and round flow.** Each round has a writing phase and a voting phase. Players submit one fib (maximum 60 characters); the real answer is rejected if the normalized text matches it. After all fibs arrive or 45 seconds passes, the real answer and submitted fibs are shuffled and votes open for 30 seconds. You cannot vote for your own fib. A missing fib or vote is skipped when the phase settles. The next round begins from the reveal control.

**Screens.** The shared screen shows the question, writing/voting progress and shuffled choices; reveal shows the correct answer and points. Phones show a text box while writing and the shuffled answers while voting.

**Scoring and placement.** A voter earns 10 points for choosing the truth. A fib author earns 10 points for every vote for their fib. A player cannot earn points for voting for their own fib. Total points determine rank; equal totals tie.

**Settings.** Rounds 3/5/7/10 (default 5); optional Kids mode excludes prompts not marked safe. Writing is fixed at 45 seconds; voting is fixed at 30 seconds.

**Timeouts and disconnects.** Writing timeout opens voting with the fibs submitted so far; voting timeout settles votes received so far. Disconnected players do not pause either timer. There is no turn-based disconnect rule.

**Content.** 100 question/true-answer prompts, picked at random for each match. 12 are marked not kid-safe; the Kids mode pool has 88.

**Status and limits.** Playable. Choice IDs are assigned after shuffling, so the phone cannot identify the truth from the choice ID. No human moderation or category-fit check is present for authored fibs.

## Bomb Pass

**Goal and players.** Avoid holding the bomb when its hidden fuse expires. 2–8 players.

**Setup and round flow.** The first player holds a bomb with a randomly chosen hidden fuse of 10–22 seconds. The holder taps three times to unlock Pass, then chooses any other living player. The fuse continues to run while the bomb is passed. When it expires, its holder is eliminated; a fresh fuse starts with the first remaining player in the alive list. Continue until one player remains.

**Screens.** The shared host/TV shows holder, living/eliminated players, defuse taps and notices; fuse duration/deadline is not published. The phone tells each player if they hold the bomb and offers the three-tap control, then buttons to pass to living opponents. No private answer or hand is used.

**Scoring and placement.** The survivor receives 1 point; everyone else receives 0. The survivor ranks first, followed by elimination order in reverse (the longest-surviving eliminated player ranks highest among those out).

**Settings.** None.

**Timeouts and disconnects.** Fuse expiry eliminates the holder automatically. There is no separate disconnect or ordinary-turn timeout; if an active holder stays disconnected before the fuse expires, the fuse still resolves.

**Content.** Random 10–22-second fuses and a fixed three-tap unlock; no question bank.

**Status and limits.** Playable. Fuse length is intentionally hidden from every public snapshot, and a pass does not reset it. No ability to choose fuse difficulty is registered.

## Hot Potato Meteor

**Goal and players.** Keep the meteor moving by solving its short arithmetic question and flinging it to a neighbor. Do not hold it at impact. 2–8 players.

**Setup and round flow.** The first player holds the meteor at heat level 1. The holder selects a direction (left/right in the living-player ring) and answers a generated three-choice addition problem. A wrong answer is rejected and the same holder may try again. A correct answer passes the meteor and generates another prompt; the current hidden fuse continues. When that fuse expires, the holder is eliminated, heat rises and the first remaining player holds the meteor with a new fuse. Last survivor wins.

**Screens.** The shared screen shows holder, heat, addition prompt, choices, player status and impact notices. The holder's phone selects left/right and one of three numeric answers. Other phones show their safe/eliminated state and heat.

**Scoring and placement.** Last survivor gets 1 point; others get 0. Placement is survivor first, then elimination order in reverse.

**Settings.** None.

**Timeouts and disconnects.** The hidden fuse starts at 12.8–19.799 seconds at heat 1. After each impact, its base is `max(6 seconds, 14 seconds − 1.2 seconds × heat)`, plus a random 0–6.999 seconds. It automatically eliminates the current holder. There is no separate disconnect timeout. A wrong answer does not change the holder or consume a separate action timer.

**Content.** Random sums of two integers from 2 to 10 with three generated answer choices; no fixed prompt set.

**Status and limits.** Playable. **Built difference:** the design description called this a three-choice mini-prompt, but the built prompt generator currently produces addition questions only. Correct passes keep the current fuse rather than restarting it; a fresh fuse begins after an impact.

## Pass the Poison

**Goal and players.** Outlast the other players by offering covered cups and avoiding poison. 2–8 players.

**Setup and round flow.** Each player starts with three lives. The holder secretly chooses a target (any other living player) and whether to Pass or Keep the poison. The target then chooses Accept & Drink or Swap / Reject. The chosen combination determines who loses one life: if Pass was chosen, Accept hurts the target and Swap hurts the holder; if Keep was chosen, Accept hurts the holder and Swap hurts the target. At zero lives, a player is eliminated. After a drink, the next living player after the holder becomes the new holder. Continue until one player remains.

**Screens.** The shared host/TV shows two covered cups, the holder/target, stage, lives, round and elimination state; it does not show the poison choice. The holder's private phone selects a target and Pass/Keep. The target phone offers Accept or Swap. The holder's phone privately reminds them of their selection after the offer. Other players see the public state only.

**Scoring and placement.** Placement favors survivors, then the player who lasted longer among eliminated players. Game points equal remaining lives times 100 (initially 300); this is not a one-point winner-only score.

**Settings.** None.

**Timeouts and disconnects.** There is no action timer or automatic timeout. If the holder or target disconnects and does not return, the game can stall; return the room to the lobby to end it.

**Content.** Two covered-cup outcomes represented by a secret Pass/Keep choice; three lives per player. No prompt pack.

**Status and limits.** Playable. **Built difference:** the code has a two-stage holder/target choice and scores remaining lives ×100, not the earlier simplified “last survivor gets 1” design text. The selected target and decision have no timeout.

## Coming-soon party titles

### Bomb Defuse

**Goal and players.** The registry concept is “Work together under pressure.” Player count and cooperative objective details are not decided.

**Setup and round flow.** Not implemented; puzzle, defuse sequence, success/failure and round flow remain open.

**Screens.** No host or phone game screens exist.

**Scoring and placement.** Not specified.

**Settings.** None registered.

**Timeouts and disconnects.** Not specified.

**Content.** No content set is defined.

**Status and limits.** Coming Soon; do not infer a game from its title.

### Bumper Blobs

**Goal and players.** The registry concept is “A colorful collision course.” Player count and objective are not decided.

**Setup and round flow.** Not implemented; movement, collision and finish rules remain open.

**Screens.** No host or phone game screens exist.

**Scoring and placement.** Not specified.

**Settings.** None registered.

**Timeouts and disconnects.** Not specified.

**Content.** No content set is defined.

**Status and limits.** Coming Soon; do not infer a game from its title.

### Mini-Golf Showdown

**Goal and players.** The registry concept is “Line up your perfect shot.” Player count and golf rules are not decided.

**Setup and round flow.** Not implemented; course, turns and stroke rules remain open.

**Screens.** No host or phone game screens exist.

**Scoring and placement.** Not specified.

**Settings.** None registered.

**Timeouts and disconnects.** Not specified.

**Content.** No course set is defined.

**Status and limits.** Coming Soon; do not infer rules from the title or a commercial game.
