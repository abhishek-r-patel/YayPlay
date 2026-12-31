# Word games

This document describes the Word games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) cover common room behavior. Both games use the same two-step check on answers.

## How answers are checked

1. **Format.** The answer must start with the round's letter and use allowed characters.
2. **Built-in list.** A unique answer found in the list for that category and letter scores straight away. Matching ignores capitals, spaces and punctuation, and treats simple plurals as the same word.
3. **Host check.** Unique answers not on the list appear on the host screen. The host taps **Accept** for each one that counts, then **Score the round**. This step lasts 60 seconds, is skipped when there is nothing to check, and anything not accepted by then scores nothing.

The lists are in [wordLists.ts](../src/games/wordLists.ts). They are not complete, which is why the host has the final say. A host who also plays can accept their own answers.

## Word Rush

**Goal and players.** Submit as many different valid words as possible, each starting with the round's letter; earn points only for words no other player submits. 2–8 players.

**Setup and round flow.** The host selects rounds, seconds per round and optional Kids mode. The game randomly picks the requested number of prompts from its filtered pool without replacement. Players can submit multiple words. `I'm done` marks that player finished but does not end the round until every connected player is done or the timer expires. The reveal shows which submissions were unique. Any player can advance from the reveal to the next prompt.

**Screens.** The shared board shows category, starting letter, timer, answer counts, scores and (at reveal) unique answers. Each phone shows the prompt and a word-entry control, submitted answers, an `I'm done` control and current status. No answer text is shown to other players before reveal.

**Scoring and placement.** Inputs are trimmed, converted to lowercase and must contain 1–32 English letters beginning with the required letter. Repeated submissions by the same player count once. Each different word submitted by exactly one player earns that player 100 points once it passes the list or host check; duplicates earn 0 to everyone who submitted them. Total points decide placement; ties share a rank. The game has a unique winner only when the top total is not tied.

**Settings.** Rounds 3/5/7/10 (default 5); timer 30/45/60/90 seconds (default 60); optional Kids mode (off by default).

**Timeouts and disconnects.** When the timer expires, the round settles using entries received so far; missing entries score zero. Disconnected players do not have to mark done for the connected players to finish, but the timer still bounds the round. A reveal waits for a player to advance it; it has no automatic timeout. Rejoining can rebind the player's submissions and score.

**Content.** 16 category-and-letter prompts; one (“Movies or shows”) is not marked kid-safe, leaving 15 in Kids mode. Prompts are selected randomly; the requested maximum of 10 rounds is available in either mode.

**Status and limits.** Playable. “Valid” means on the built-in list or accepted by the host. One player's Done action does not end everyone else's time.

## Category Crunch

**Goal and players.** Submit one answer for a category and starting letter; earn points only when no other player submits the same answer. 2–8 players.

**Setup and round flow.** The host selects rounds, seconds per round and optional Kids mode. The game picks prompts at random without replacement from the filtered pool. Each player can submit one answer. If all players answer early, the round reveals immediately; otherwise it ends at the timer. The reveal advances automatically after 12 seconds, or a player can advance it sooner.

**Screens.** The shared board shows the category, letter, countdown, answer progress, and then the submitted answers, points and totals. Each phone shows the category and letter with one text field and submission status; after reveal it can proceed to the next round.

**Scoring and placement.** An answer must be 2–40 characters, start with the displayed letter, and contain only English letters, spaces, apostrophes or hyphens. The format check rejects answers made from only one repeated letter. Each answer given by exactly one player earns 10 points once it passes the list or host check. Duplicates and missing answers earn zero. Total points determine placement; tied scores share rank. A unique winner is recorded only when the highest total is untied.

**Settings.** Rounds 3/5/7/10 (default 5); timer 15/20/30 seconds (default 20); optional Kids mode (off by default).

**Timeouts and disconnects.** The round ends when all players answer or the timer expires; missing players get zero. Reveal lasts 12 seconds before the next round starts automatically. Rejoining can rebind a player's answer and score. There is no separate disconnect timeout.

**Content.** 32 category-and-letter prompts; two (“Movies or shows” and “Famous brands”) are not marked kid-safe, leaving 30 in Kids mode.

**Status and limits.** Playable. “Valid answer” means on the built-in list or accepted by the host. **Built difference:** the reveal automatically advances after 12 seconds instead of waiting indefinitely for a player.
