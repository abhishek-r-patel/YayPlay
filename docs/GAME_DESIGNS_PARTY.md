# Party games

This document describes the party games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) define the common room behavior. Built-game settings and content are verified against the registry and logic. A game marked **Planned** is not in the app yet.

## Quiz Show

**Goal and players.** Choose the correct answer to each four-option trivia question as quickly as possible. 2–8 players.

**Setup and round flow.** The host chooses a pack or Mixed, number of rounds and seconds per question. Each player can answer once. A question is revealed when all players answer or its timer expires; the next question follows after 8 seconds. The game ends after the available selected questions are used.

**Screens.** The shared board shows question, four options, countdown, answer progress, scores and the correct answer during reveal. Each phone is a four-button buzzer labeled A–D, with current score and question count.

**Scoring and placement.** A correct answer earns `100 + max(0, round seconds − whole seconds elapsed)`. Incorrect, missing or late answers earn 0. Total scores determine placement; equal totals share rank. A unique top score is the winner.

**Settings.** Pack: Mixed (default), General, Pop Culture & Tech, Science & Geography. Rounds: 3/5/7/10 (default 5). Time per question: 15/20/30 seconds (default 20). Kids mode uses only questions marked safe.

**Timeouts and disconnects.** The question settles at the timer; unanswered players get zero. A disconnected player does not block settlement. The reveal lasts 8 seconds.

**Content.** 300 four-choice questions: 100 in each of the three packs. Kid-safe counts are 81 General, 67 Pop Culture & Tech and 54 Science & Geography, so Mixed kids mode has 202 and every pack can fill a 10-round game. Questions are picked at random for each match; a later match can repeat them. They are bundled in the app, so someone inspecting browser developer tools can read the answers.

**Status and limits.** Playable. **Built difference:** the old design listed 24 questions; the built source contains 300.

## Colour Clash

**Goal and players.** Tap the ink color, ignoring the word printed in a different color. 2–8 players.

**Setup and round flow.** The game generates all prompts before starting. Each player submits one answer per round; the first is final. Rounds 1–3 offer four colors; from round 4 onward, all six are active. All answers settle when everyone responds or the round timer expires. The next round starts 8 seconds after the reveal.

**Screens.** The shared host/TV shows the mismatched word and ink, prompt number, answer progress, scores and reveal. Each phone offers large named color buttons with distinct shapes.

**Scoring and placement.** Correct: `max(25, 100 − 3 × whole seconds elapsed)`. Wrong: −25 points, or 0 in Kids mode. No answer: 0. Placement ranks the underlying running totals; equal totals tie. Displayed placement points are clamped at zero even if the underlying total is negative.

**Settings.** Rounds 3/5/7/10 (default 5); seconds per round 10/15/20 (default 15); optional Kids mode removes the wrong-answer penalty.

**Timeouts and disconnects.** Timer expiry settles the round; unanswered players get zero. Disconnection does not pause the round. There is no turn-based disconnect rule.

**Content.** Randomly generated word/ink pairs. The available palette has six colors with labels and shapes; first three rounds use four, later rounds use six. There is no fixed question pack.

**Status and limits.** Playable. **Built difference:** prompts are generated rather than loaded from a fixed set, and six colors start in round 4 rather than being used from the first question.

## Simon Says

**Goal and players.** Watch the colored-pad sequence and reproduce as much of its beginning as possible. 2–8 players.

**Setup and round flow.** The first random sequence has three pads. Each round adds one pad. Before the first sequence only, a 5-second **Get ready** countdown gives a slow TV time to load the board. The host plays the sequence back at 0.8 seconds per pad; then players enter it on their phones and submit once. The round ends when all players submit or 15 seconds after playback ends. A player may enter up to two extra taps; only the correct starting run scores.

**Screens.** The host/TV counts down, then lights the four pads in sequence and shows round, player scores and who has submitted. Phones have four named, shape-marked pad buttons, an entered-sequence preview, Clear and Submit. After a round each phone shows its own points, and the next pattern starts after 8 seconds.

**Scoring and placement.** 10 points for each consecutive correct pad from the beginning of the submitted sequence; a wrong tap ends the scored prefix. Total points determine placement; equal totals tie.

**Settings.** Number of rounds: 3/5/7/10 (default 5). No timer setting.

**Timeouts and disconnects.** Players have 15 seconds to enter the sequence after playback ends. Missing submissions score zero. A disconnected player does not block the timer.

**Content.** A random four-pad sequence generated for each match, growing from length 3 by one each round; no prompt deck.

**Status and limits.** Playable. **Built difference:** the shared screen needs the sequence to animate it, so phones also receive it during playback; it is left out during the countdown and while players repeat it. Someone watching browser developer tools during playback can still record it.

## Fib Finder

**Goal and players.** Write a convincing false answer, then identify the real answer. 2–8 players.

**Setup and round flow.** Each round has a writing phase and a voting phase. Players submit one fib (maximum 60 characters); the real answer is rejected if the normalized text matches it. After all fibs arrive or 45 seconds passes, the real answer and submitted fibs are shuffled and votes open for 30 seconds. You cannot vote for your own fib. A missing fib or vote is skipped when the phase settles. The next round begins 8 seconds after the reveal.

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

**Setup and round flow.** Each player starts with three lives. The holder secretly chooses a target (any other living player) and whether to give them the poison or a safe cup. The target then chooses **Drink it** or **Swap the cups**. Whoever ends up drinking the poison loses one life: if the target was given the poison, drinking hurts the target and swapping hurts the holder; if the holder kept it, drinking hurts the holder and swapping hurts the target. At zero lives, a player is eliminated. After a drink, the next living player after the holder becomes the new holder. Continue until one player remains.

**Screens.** The shared host/TV shows two covered cups, the holder/target, stage, lives, round and elimination state; it does not show the poison choice. The holder's private phone picks a player and which cup they get. The target's phone offers **Drink it** or **Swap the cups**. The holder's phone privately reminds them of their selection after the offer. Other players see the public state only.

**Scoring and placement.** Placement favors survivors, then the player who lasted longer among eliminated players. Game points equal remaining lives times 100 (initially 300); this is not a one-point winner-only score.

**Settings.** None.

**Timeouts and disconnects.** There is no action timer. For an [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games) the host chooses at random: poison or safe cup for the holder (the target stays as selected), drink or swap for the target. The choice can cost a life.

**Content.** Two covered-cup outcomes represented by a secret Pass/Keep choice; three lives per player. No prompt pack.

**Status and limits.** Playable. **Built difference:** the code has a two-stage holder/target choice and scores remaining lives ×100, not the earlier simplified “last survivor gets 1” design text. A connected player has no time limit for the target or the decision.

## Bomb Defuse

**Goal and players.** A team game for 2–8 players. Everyone wins or loses together. One player is the *defuser* and sees the bomb; the others hold the manual and talk them through it. The puzzles and manual are our own.

**Setup and round flow.** A match is several bombs. Each bomb starts with an 8-second get-ready pause, in which manual holders can already read, then its own timer runs. The defuser role rotates to the next connected player for each new bomb. A bomb is defused when all its modules are solved. It explodes when the timer ends or on the third mistake.

Each bomb carries 2–4 of these modules, picked at random. Every module has exactly one correct answer.

| Module | Defuser sees | Manual explains | On a mistake |
| --- | --- | --- | --- |
| Wires | 3–6 coloured wires | Which one to cut, based on colours and order | The wrong wire stays cut |
| Symbols | 4 symbols | The order to press them, found in symbol columns | Correct presses are kept |
| Button | A coloured, labelled button | Press once, or hold and release on a timer digit | Try again |
| Code | Batteries, a lamp, a serial number and a 3-digit field | How to work out the code | Try again |

Holding the button uses two taps, **Start holding** and **Release now**, so nobody has to keep a finger pressed. The host accepts the time shown on the phone if it is within 3 seconds of the host's own clock, to allow for network delay.

**Screens.** Shared display: timer, mistakes, which modules are solved, each bomb's result and the team score, but no puzzle detail. Defuser's phone: one part of the bomb at a time, with tabs for the others. Other phones: their manual pages only, one tab each. The four pages are split between connected manual holders; one holder gets all four, and with more than four holders some pages are held twice.

**Scoring and placement.** Each defused bomb scores 100 plus one point per whole second left, and every player gets the same points. The team wins if it defuses more than half of the bombs. The result is saved as **team won** or **team lost** in personal history. Team games do not appear on the Hall of Fame and do not add to the room's win count.

**Settings.** Bombs 3/5 (default 3); time per bomb 120/180/240 seconds (default 180); difficulty Easy 2 / Normal 3 / Hard 4 modules (default Normal).

**Timeouts and disconnects.** The bomb timer keeps running. If the defuser is disconnected for 30 seconds, the next connected player takes over the same bomb. A disconnected player's manual pages are shared among the others at once. The host can press **Skip** to hand over an away defuser's bomb immediately.

**Content.** No question bank. Puzzles are generated at random and the manual is fixed; unit tests check generated puzzles can be solved from it.

**Status and limits.** Playable; on beta with unit tests, and the v17 migration is applied to testdb. It has not been played on real devices.

## Mini-Golf Showdown

**Goal and players.** 2–8 players. Finish the holes in the fewest total strokes. The courses are our own.

**Setup and round flow.** Players take turns, so only one ball moves at a time. The order is random on the first hole; on later holes the player with the fewest strokes so far shoots first. The active player aims and sets power, then hits. After everyone has finished the hole, the scorecard stays for 8 seconds and the next hole starts.

A hole is finished for a player when the ball drops into the cup or the player reaches 8 strokes. A ball crossing the cup too fast rolls over it.

| Obstacle | What it does |
| --- | --- |
| Walls and course edges | The ball bounces and loses a little speed |
| Bumpers (round posts) | The ball bounces off faster |
| Sand | Slows the ball quickly |
| Water | One penalty stroke (two strokes counted in total) and the ball goes back to where it was hit from |

Balls do not collide with each other.

**Screens.** Shared display: the top-down course, the rolling ball, whose turn it is and the scorecard. Active player's phone: a course view with an aim line, drag to aim or ±2°/±10° buttons, a power slider and **Hit the ball**. Other phones show the course and their strokes.

**Scoring and placement.** Fewest total strokes wins; equal totals share rank. A unique lowest total is the winner. Platform points are `holes × 8 − total strokes`.

**Settings.** Holes 3/6/9/18 (default 3). Holes are always played in order from hole 1.

**Timeouts and disconnects.** 30 seconds per shot. When it expires, one stroke is added and the ball does not move. After 60 seconds away, or when the host presses **Skip**, each of that player's shots is timed out at once, so they reach 8 strokes without long waits.

**Content.** 18 courses in [courses.ts](../src/games/mini-golf-showdown/courses.ts). The shot physics is in [physics.ts](../src/games/mini-golf-showdown/physics.ts); the host computes each shot and sends the path, which other screens replay. A unit test checks every hole can be finished within 4 strokes.

**Status and limits.** Playable; on beta with unit tests, and the v18 migration is applied to testdb. It has not been played on real devices.

## Bumper Blobs

**Goal and players.** 2–8 players. Knock the other blobs off the platform and stay on the longest.

**Setup and round flow.** Aim then launch, not a live joystick. Each turn every player has 15 seconds to set a direction and power in secret, or to choose **Stay still**. When everyone has chosen, all blobs launch together and bounce off each other. A blob whose centre leaves the platform is out. The platform then shrinks by 8%, and a blob left outside the new edge is out too. A dashed ring shows that next edge while you aim. A round ends when one blob or none is left, or after 10 turns.

A knocked-out player becomes a ghost. Each turn a ghost picks a living blob and one of 8 directions to give it a small push, or skips. Several ghosts pushing the same blob add up only to a fixed limit, so ghosts can tip a close call but cannot fling a blob from the middle.

**Screens.** Shared display: the platform, the blobs, the launch as it happens, who has locked in (not what they chose) and the scores. Phone: drag on the platform or use the turn buttons to aim, a power slider, **Lock in launch** and **Stay still**. A ghost's phone shows the living players and an 8-arrow pad.

**Scoring and placement.** In each round a player scores one point for every blob they outlasted. The blobs that lasted longest get 2 more. Blobs that fall on the same turn score the same. Most points after the last round wins; equal totals share rank. A unique highest total is the winner.

**Settings.** Rounds 3/5/7 (default 3).

**Timeouts and disconnects.** No aim in time means the blob stays still (it can still be bumped). The game does not wait for disconnected players.

**Content.** None. The movement is in [physics.ts](../src/games/bumper-blobs/physics.ts); the host computes each launch and sends the paths, which other screens replay.

**Status and limits.** Playable; on beta with unit tests, and the v19 migration is applied to testdb. It has not been played on real devices.

## Tambola

**Built in the feature branch; beta migration and merge pending.** The owner approved these rules on 2027-01-02. The code has private tickets, timed calls, shared claim checks, host pause, a caller voice and full 3D/2D phone and TV screens.

**Goal and players.** Also called Housie. Mark the called numbers on your ticket and be first to claim each prize. 2–10 players. Prizes are points only, never money.

**Setup and round flow.** Each player gets 1–3 private tickets. A ticket has 3 rows and 9 columns with 15 numbers: 5 in each row and at least 1 in each column. Column 1 holds 1–9, column 2 holds 10–19 and so on, and the last holds 80–90. Numbers rise down each column. The host calls 1–90 in random order without repeats.

Players tap a prize to claim it. The host checks the claim against the called numbers, using any one of that player's tickets; a prize cannot be made up from two tickets.

| Prize | What you need on one ticket | Points |
| --- | --- | ---: |
| Early Five | Any 5 called numbers | 10 |
| Four Corners | The first and last numbers of the top and bottom rows | 15 |
| Top, Middle and Bottom Line | All 5 numbers in that row | 15 each |
| Full House | All 15 numbers | 40 |
| Second Full House (optional) | All 15 numbers, by a different player | 20 |

- **Sharing.** The first valid claim for a prize keeps the current number open for at least 5 more seconds. Everyone with a valid claim for it before the next number splits the points, rounded up. This stops a faster connection deciding the winner.
- **Wrong claim.** That player cannot claim during the next two numbers. The message is gentle.
- **Late claim.** Allowed while the prize is still open.
- **Pause.** The host can pause and resume. Calling also pauses while every player is disconnected.
- **End.** After the last Full House is settled, or 15 seconds after the 90th number. Unclaimed prizes lapse.

**Screens.** The shared display shows the current number in large type, the last five calls, the 1–90 board, the prizes with their winners, and the players. The 3D version is a wooden number board on the shared table: called numbers light up and the newest ball rolls out of a cage. The 2D version is a flat 1–90 board with the same information. Phones show one ticket at a time with a tab for each ticket, and the prize buttons below. Tapping an uncalled number says **Not called yet**. A calm progress ring shows when the next number is due, in place of the red countdown.

**Caller voice.** The browser's own speech reads each number. It is on by default on the host page only, so a second screen does not repeat it; a TV connected through `/display` has a **Voice** button. It follows the sound setting. A screen without speech loses nothing, because the number is always shown.

**Scoring and placement.** The most points wins; equal totals share rank. A unique highest total is the winner, and equal top scores are a draw.

**Settings.** Tickets each 1/2/3 (default 1); call speed 5/8/12 seconds (default 8); marking Tap/Auto (default Tap); Full Houses 1/2 (default 1).

**Timeouts and disconnects.** Nothing waits for one player, so there is no away move. A returning player keeps their tickets and can still claim open prizes. Marks are kept on the phone and are only a reading aid; a phone without saved marks starts with every called number marked.

**Content.** Tickets and the call order are generated at random. There is no prompt pack.

**Status and limits.** Built locally and covered by rule and layout tests; the v26 migration and beta merge are pending. On a 360-pixel phone each ticket square is about 38 pixels wide, so real small-phone checks remain open. This is the first game using the shared stage layout with 10 players.
