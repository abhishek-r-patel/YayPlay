# Word games

This document describes the Word games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) cover common room behavior. Word Rush and Category Crunch use the same two-step check on answers. A game marked **Planned** is not in the app yet.

## How answers are checked

1. **Format.** The answer must start with the round's letter and use allowed characters.
2. **Built-in list.** A unique answer found in the list for that category and letter scores straight away. Matching ignores capitals, spaces and punctuation, and treats simple plurals as the same word.
3. **Host check.** Unique answers not on the list appear on the host screen. The host taps **Accept** for each one that counts, then **Score the round**. This step lasts 60 seconds, is skipped when there is nothing to check, and anything not accepted by then scores nothing.

The lists are in [wordLists.ts](../src/games/wordLists.ts). They are not complete, which is why the host has the final say. A host who also plays can accept their own answers.

## Word Rush

**Goal and players.** Submit as many different valid words as possible, each starting with the round's letter; earn points only for words no other player submits. 2–8 players.

**Setup and round flow.** The host selects rounds, seconds per round and optional Kids mode. The game randomly picks the requested number of prompts from its filtered pool without replacement. Players can submit multiple words. `I'm done` marks that player finished but does not end the round until every connected player is done or the timer expires. The reveal shows which submissions were unique. The next prompt follows after 8 seconds.

**Screens.** The shared board shows category, starting letter, timer, answer counts, scores and (at reveal) unique answers. Each phone shows the prompt and a word-entry control, submitted answers, an `I'm done` control and current status. No answer text is shown to other players before reveal.

**Scoring and placement.** Inputs are trimmed, converted to lowercase and must contain 1–32 English letters beginning with the required letter. Repeated submissions by the same player count once. Each different word submitted by exactly one player earns that player 100 points once it passes the list or host check; duplicates earn 0 to everyone who submitted them. Total points decide placement; ties share a rank. The game has a unique winner only when the top total is not tied.

**Settings.** Rounds 3/5/7/10 (default 5); timer 30/45/60/90 seconds (default 60); optional Kids mode (off by default). Each player can add up to 20 words a round. A long list of words to check reaches the host 40 at a time, each set with its own minute.

**Timeouts and disconnects.** When the timer expires, the round settles using entries received so far; missing entries score zero. Disconnected players do not have to mark done for the connected players to finish, but the timer still bounds the round. A reveal lasts 8 seconds. Rejoining can rebind the player's submissions and score.

**Content.** 16 category-and-letter prompts; one (“Movies or shows”) is not marked kid-safe, leaving 15 in Kids mode. Prompts are selected randomly; the requested maximum of 10 rounds is available in either mode.

**Status and limits.** Playable. “Valid” means on the built-in list or accepted by the host. One player's Done action does not end everyone else's time.

## Category Crunch

**Goal and players.** Submit one answer for a category and starting letter; earn points only when no other player submits the same answer. 2–8 players.

**Setup and round flow.** The host selects rounds, seconds per round and optional Kids mode. The game picks prompts at random without replacement from the filtered pool. Each player can submit one answer. If all players answer early, the round reveals immediately; otherwise it ends at the timer. The next round starts 8 seconds after the reveal.

**Screens.** The shared board shows the category, letter, countdown, answer progress, and then the submitted answers, points and totals. Each phone shows the category and letter with one text field and submission status; after the reveal it shows that player's points.

**Scoring and placement.** An answer must be 2–40 characters, start with the displayed letter, and contain only English letters, spaces, apostrophes or hyphens. The format check rejects answers made from only one repeated letter. Each answer given by exactly one player earns 10 points once it passes the list or host check. Duplicates and missing answers earn zero. Total points determine placement; tied scores share rank. A unique winner is recorded only when the highest total is untied.

**Settings.** Rounds 3/5/7/10 (default 5); timer 15/20/30 seconds (default 20); optional Kids mode (off by default).

**Timeouts and disconnects.** The round ends when all players answer or the timer expires; missing players get zero. The reveal lasts 8 seconds. Rejoining can rebind a player's answer and score. There is no separate disconnect timeout.

**Content.** 32 category-and-letter prompts; two (“Movies or shows” and “Famous brands”) are not marked kid-safe, leaving 30 in Kids mode.

**Status and limits.** Playable. “Valid answer” means on the built-in list or accepted by the host.

## Hidden Word Race

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Everyone races to find the same secret 5-letter word. 2–8 players.

**Setup and round flow.** Each player has 6 guesses. After a guess, every letter is marked as in the right place, in the word but elsewhere, or not in the word. Repeated letters are marked only as often as they appear. Any five letters count as a guess; there is no dictionary check. The round ends when everyone has finished or time runs out, and the word shows for 6 seconds.

**Screens.** The shared display shows each player's marks without their letters, in 3D tiles or 2D. Phones show the player's own guesses and an on-screen keyboard. Marks use symbols as well as colours.

**Scoring and placement.** Solving on guess 1–6 scores 100, 90, 80, 70, 60 or 50, plus up to 20 for speed. An unsolved word scores 0. Most points wins; equal totals share rank.

**Settings.** Words 3/5/7 (default 5); minutes each 2/3 (default 3); Kids mode (default Off).

**Timeouts and disconnects.** Nothing waits for a missing player.

**Content.** About 1,000 common words, at least 400 of them for Kids mode. Words spelt differently in British and American English are left out. The secret word stays on the host until the reveal.

## Secret Word Teams

**Planned, not built.** Rules approved on 2027-01-02. It depends on side results in the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Two teams race to find their own words from one-word clues. 4–10 players.

**Setup and turn flow.** Players choose a team and the app evens them out, with at least 2 in each. One player in each team gives the clues and sees the secret map of 25 words.

| Words on the board | Number |
| --- | ---: |
| Starting team | 8 |
| Other team | 7 |
| Neutral | 9 |
| Trap | 1 |

The clue-giver types one word and a number. Teammates may then open up to that number of words plus one, or stop early. A neutral or rival word ends the turn. Opening the trap loses the game. The first team to open all its words wins.

- **Voting.** A word opens when more than half the connected guessers pick it. When time ends, the most votes opens; a tie ends the turn.
- **Clues.** One word that is not on the board and does not contain a board word. The host can cancel an unfair clue, which ends the turn.

**Screens.** The shared display shows the 25 words as 3D or flat 2D cards, and never the secret map. Clue-givers' phones show the map; other phones show the words and voting.

**Scoring and placement.** Each game won is 100 points for the whole team. The winning team shares first place and the other shares second.

**Settings.** Games 1/3 (default 1), with new clue-givers each time; time for a clue, and again for guessing, 60/90/120 seconds (default 90); Kids mode (default Off).

**Timeouts and disconnects.** With no clue in time, the turn passes. If the clue-giver is away for 30 seconds, a teammate takes over.

**Content.** The single words from the 300 drawing words.
