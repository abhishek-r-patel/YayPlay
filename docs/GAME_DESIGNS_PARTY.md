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

## Raja Mantri Chor Sipahi

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** The paper-chit game: the Mantri tries to find the Chor. 4–10 players.

**Setup and round flow.** Everyone opens a secret chit (8 seconds). The shared display then shows who the Raja and the Mantri are; everyone else is a suspect. Suspects talk, and can tap a ready-made line such as "It wasn't me!" to show it. The Mantri has 15 seconds to name as many suspects as there are Chors. All chits open for 8 seconds, then the next round starts. Each player is Raja, and Mantri, the same number of times.

| Players | Chors | Stake for each Chor |
| --- | ---: | ---: |
| 4–5 | 1 | 800 |
| 6–8 | 2 | 400 |
| 9–10 | 3 | 300 |

**Witness.** With 5 or more players, one Sipahi secretly learns who one Chor is. The display never says who the witness is.

**Screens.** The shared display shows 3D folded chits that open on the table, or a flat 2D version, with the talk lines and scores. Phones show the player's own chit, hidden until they hold a button.

**Scoring and placement.** Raja 1,000 and Sipahi 500 each round. The Mantri earns the stake for each Chor caught; a Chor who escapes earns that stake instead, and a caught Chor earns 0. The highest total wins; equal totals share rank.

**Settings.** Times as Raja 1/2/3 (default 2); talk time 15/30/45 seconds (default 30); Witness On/Off (default On).

**Timeouts and disconnects.** If the Mantri does not choose in time, or is away, the host chooses at random.

**Content.** A short list of original talk lines.

## Filmy Charades

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Act out a Bollywood film name without speaking. 3–10 players. People in different homes need their own video call.

**Setup and turn flow.** The actor gets 10 seconds to pick 1 of 3 films, and may press **Show 3 others** once per turn. With no pick, the host picks one of the three. In Mixed, the three are one Easy, one Medium and one Hard. The shared display shows a blank for each word and the timer. When someone says a word correctly, the actor taps it and it appears. When someone says the whole name, the actor taps **Got it** and chooses who guessed it. At half time the display shows the film's decade. The answer stays up for 6 seconds, and during that time the host can cancel the points.

**Screens.** The shared display is 2D only, because there is no board. It never shows the film name early. The actor's phone shows the name and its words; other phones show the blanks and scores.

**Scoring and placement.** The actor and the guesser each get 20–100 points, falling with time, plus 10 for a Medium film or 20 for a Hard one. Nobody scores if time runs out. Most points wins; equal totals share rank.

**Settings.** Level Easy/Medium/Hard/Mixed (default Mixed); Kids mode (default Off); turns each 1/2/3 (default 1); time 60/90/120 seconds (default 90).

**Timeouts and disconnects.** An actor who is away for 15 seconds is skipped.

**Content.** 1,500 Hindi film names in English letters: 400 Easy, 500 Medium and 600 Hard, with at least 100 in each marked for Kids mode. Easy means very well known, short and simple to act. Hard means long, abstract or less familiar. Names have at most 8 words. Adult titles and dubbed South Indian films are left out. The game uses names only: no posters, photos, songs or dialogue.

**No repeats in a session.** A film that has been acted does not come back until the room ends, even after **Play again**, another game or a host refresh. A film that was offered but not picked can return. If a level runs out, its oldest films return first.

## Night in the Village

**Planned, not built.** Rules approved on 2027-01-02. It depends on side results in the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Find the bandits (*Daku*) hiding in the village, or rob it without being caught. 5–10 players. There is no gore: people are robbed and leave the village.

| Players | Daku | Detective | Doctor | Villagers |
| --- | ---: | ---: | ---: | ---: |
| 5–6 | 1 | 1 | 1 | 2–3 |
| 7–8 | 2 | 1 | 1 | 3–4 |
| 9–10 | 3 | 1 | 1 | 4–5 |

**Setup and round flow.** Everyone sees their role for 10 seconds.

1. **Night, 25 seconds.** The Daku choose someone to rob and can see each other's choice; a tie is settled at random. The Detective checks one person. The Doctor protects one person, but not the same one two nights running. Villagers answer a harmless question, so that tapping gives nobody away.
2. **Morning.** The display says what happened. Nobody is robbed on the first night.
3. **Talk, then vote.** Voting is secret until its 20 seconds end. The most votes sends that player out; a tie sends nobody. Most players can agree to vote early.

The village wins when every Daku is out. The Daku win when they equal the number of other players.

**Players who are out** secretly guess a Daku each day for bonus points. They are never shown secret roles.

**Screens.** The shared display shows a 3D village that changes from night to day, or a flat 2D version. It never shows a hidden role. Phones show the player's role only while a button is held.

**Scoring and placement.** The winning side shares first place and the other side shares second. Winning earns 100 points, still being in the village 20, each vote for a Daku 10, and each correct guess after leaving 5.

**Settings.** Talk time 60/90/120/180 seconds (default 90); show a player's role when they leave On/Off (default On).

**Timeouts and disconnects.** Nothing waits. A missing player's action or vote is skipped.

**Content.** Original story lines and harmless questions.

## On the Same Page

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Guess where a clue sits on a scale, such as cheap to expensive. 3–10 players.

**Setup and turn flow.** The clue-giver secretly sees a point from 0 to 100 and has 45 seconds to type a clue. Everyone else has 30 seconds to mark the scale. The answer shows for 6 seconds. A clue has at most 40 letters, no numbers, and none of the words on the scale.

**Screens.** The shared display shows a large dial in 3D or 2D, and everyone's marks at the reveal. Phones show a slider with fine adjustment buttons.

**Scoring and placement.** Within 5 earns 40 points, within 12 earns 30, and within 20 earns 20. The clue-giver earns the rounded average of the guessers. Most points wins; equal totals share rank.

**Settings.** Clues each 1/2/3 (default 1); Kids mode (default Off).

**Timeouts and disconnects.** A clue-giver who is away or gives no clue is skipped. Missing marks score 0.

**Content.** 100 original scales, each marked for Kids mode or not.

## Who's Most Likely To?

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Vote for the friend who best fits a prompt, and try to agree with the group. 3–10 players.

**Setup and round flow.** Everyone has 20 seconds to vote in secret, and cannot vote for themselves. The result shows for 8 seconds. Each player can skip one prompt per game, and the display does not say who did.

**Screens.** The shared display is 2D only. It shows the prompt, how many people have voted, and then only the top name or names. It never shows full totals or who voted for whom.

**Scoring and placement.** 10 points for voting with the biggest group; in a tie, every tied group scores. Most points wins; equal totals share rank.

**Settings.** Prompts 5/10/15 (default 10); Kids mode (default Off).

**Timeouts and disconnects.** A missing vote scores 0 and nothing waits.

**Content.** 150 kind, original prompts. Nothing about looks, money, religion, politics or relationships.

## Funny Answers

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Write the funniest answer to a silly prompt. 3–8 players.

**Setup and round flow.** Everyone answers the same prompt in 60 seconds, using up to 80 letters. Answers then appear without names, and everyone has 20 seconds to vote for one that is not their own. Results show for 8 seconds. The host can hide a rude answer, which then cannot win votes.

**Screens.** The shared display is 2D only and shows the prompt, the answers and then the names and votes. Phones have one text box, then the voting buttons.

**Scoring and placement.** 100 points a vote. Most points wins; equal totals share rank.

**Settings.** Rounds 3/5/7 (default 5). There is no Kids mode, because typed answers cannot be promised to be safe.

**Timeouts and disconnects.** Missing answers and votes are skipped. A round with fewer than 2 answers moves on without voting.

**Content.** 200 original prompts. The game is close to Fib Finder, so it is built late.

## Where in India?

**Planned, not built.** Rules approved on 2027-01-02. **Blocked:** do not start until the map has passed a legal check, because India has rules about how its borders are shown. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Mark a place on a map as closely as possible. 2–8 players.

**Setup and round flow.** Everyone gets the same place and 20 seconds. Tap the map, then adjust with arrow buttons. The answer and everyone's marks show for 6 seconds.

**Screens.** The shared display shows the map in 3D or 2D. Phones show a flat map.

**Scoring and placement.** 100 points within 25 km, falling evenly to 0 at 800 km, plus up to 20 for speed when within 200 km. Most points wins; equal totals share rank.

**Settings.** Places 5/10/15 (default 10); level Easy/Hard (default Easy).

**Timeouts and disconnects.** A missing mark scores 0 and nothing waits.

**Content.** 200 places: cities, monuments, rivers and other landmarks.
