# Card games

This document describes the card games in `src/games/registry.ts`. The [catalogue and shared rules](GAME_DESIGNS.md) define platform behavior and status. A game marked **Planned** is not in the app yet. The name **yUno** is separate from the party game **Colour Clash**.

## yUno

**Goal and players.** Empty your hand first. 2–10 players.

**Setup and turn flow.** The host deals seven cards per eligible player from a 108-card deck. A dealer is selected by drawing; tied high draws are repeated. The next player starts unless the opening card changes the order. On your turn, play a card matching color, number or action, or draw one card. You may play that just-drawn card if it is playable; otherwise the turn passes. You cannot draw and then play another card from your hand. Draw penalties do not stack. Skip, Reverse, Draw Two, Wild and Wild Draw Four work as described in the in-app guide. An opening Wild waits for the next player to choose a color; an opening Wild Draw Four is returned to the deck and replaced.

A Wild Draw Four is allowed only if you have no card of the active color. The next eligible player may accept four cards or challenge. A valid challenge makes the player who used it draw four; an invalid challenge makes the challenger draw six. The chosen color remains active. A final Draw Two or Wild Draw Four resolves before a round winner is settled. When a player is down to one card, they can call it; another player can catch the missed call before making their next valid move, causing the player to draw two.

**Screens.** The host/TV shows the active discard, chosen color, roster, turn, last move, timer and standings without exposing hands. The player's phone shows only their hand and controls, including draw, play, call/catch and Wild color choice. A Wild Draw Four challenge reveals the played hand only to the eligible challenger. A host-player seat can use the separate host-play tab or reveal controls on the private host screen.

**Scoring and placement.** Classic 500: a round winner gains the value of opponents' remaining cards (number value; colored action cards 20; Wilds 50); first to 500 wins. Quick game ends after one round; its round winner is explicitly ranked first even if all card-point totals are zero, and other players are tied/ranked by their stored scores. Full podium plays one continuous round; finished players are skipped, and places earn `N − rank` points (first gets N−1, last gets 0). Equal Classic scores share a rank. DQ players are listed separately and have no placement.

**Settings.** Match format: Classic 500 (default), Quick game or Full podium. Turn timer: Off (default), 30, 60 or 90 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped. A Wild Draw Four decision expires after 60 seconds and is treated as accepting the draw. If a player disconnects during a turn, their remaining turn time is paused and they get 60 seconds to reconnect while at least one other player is connected; after that the turn is skipped. The host can press **Skip** to do this at once. A disconnected player in a playable-drawn-card choice automatically keeps it after 60 seconds. A temporary disconnect preserves the seat; voluntarily leaving is only permitted between rounds and disqualifies the player. Reopening the room link on the same phone returns to its seat. Another phone needs host approval, not a remembered credential.

**Content.** One 108-card deck with four colors, number cards, Skip, Reverse, Draw Two, Wild and Wild Draw Four; no prompt pack.

**Status and limits.** Playable. The three match formats and host settings are implemented. **Built difference:** Quick game and Full podium are now implemented rather than planned. yUno's host-local authority and limited challenger reveal remain important privacy boundaries; the host browser must stay open.

### yUno how to play

The digital game is based on the 108-card Mattel UNO Deluxe M2062 rules, reviewed for the game guide. YayPlay uses its own wording and implementation and does not imply endorsement or affiliation.

1. **Start:** Deal seven cards to each player and select a dealer by drawing. A number card counts at face value; a symbol card counts zero. Redraw tied highest draws. The player after the dealer normally starts.
2. **Play or draw:** Match the active color, number or action; any Wild may be played. Or draw one card even if you have a legal play. A playable drawn card may be played immediately; no other hand card may be played after drawing.
3. **Actions:** Skip misses the next turn. Reverse changes direction; with two players it acts as a skip. Draw Two makes the next player draw two and miss their turn. Draw penalties do not stack. A Wild chooses a color. Opening Draw Two and Skip affect the first player's turn; opening Reverse changes direction and makes the dealer start; opening Wild is chosen by the player after the dealer. Opening Wild Draw Four is replaced.
4. **Challenge:** Use Wild Draw Four only if your hand has no card matching the active color. The affected next player may accept four cards and lose the turn or challenge. A correct challenge makes the card player draw four and gives the challenger the next turn. A failed challenge makes the challenger draw six and lose the turn. The challenge reveal is private to that challenger.
5. **Last card:** Call when a play leaves one card. Another player may catch the missed call before their first valid move and make the player draw two. A missed call is not penalized automatically.
6. **Round and match:** Empty your hand to win the round. Resolve a final draw effect first. Score other players' remaining cards: numbers at face value, colored action cards 20, Wilds 50. In Classic 500, the first player reaching 500 wins. The dealer rotates clockwise between rounds. When the draw pile runs out, keep the top discard and shuffle the rest; if no cards can be drawn, draw as many as remain.
7. **YayPlay rules:** Wild Draw Four decisions time out after 60 seconds as acceptance. Leaving between rounds is disqualification; disconnecting alone is not. A sole eligible player wins by walkover, which is not included in global rankings. Adding a player requires restarting the match.
8. **Get your place back:** Reopen the room link on this phone. On another phone, choose **I was already playing**, pick your name and ask the host to let you back in. Your cards and score stay with the approved place, and the old phone loses access. Requests last three minutes, without ending the room or freeing the seat. A name alone never opens private cards. This is on by default, and place codes are retired on beta/testdb; see the [rollout history](IMPLEMENTATION_PLAN.md#step-c-remove-the-place-code).

### Phone CardHandPad

The phone shows the whole hand at once: cards shrink as the hand grows, so there is no scrolling. It uses 3D cards when its scene loads, with accessible 2D card buttons underneath. If the 3D hand cannot load, the 2D controls remain and a notice explains why. Only playable cards are enabled on the player's turn while connected and without an action pending. Left/Right moves keyboard focus across the hand. Draw, Call last card and Catch missed call are separate labeled actions. Playing a Wild opens a color dialog with visible names, shapes and 1–4 keyboard shortcuts; Escape/cancel closes it. The turn banner reports whose action is pending, reconnection or confirmation state.

The optional turn timer and recovery flow are YayPlay additions, not standard card-game rules. The challenge recipient may retain information they saw in the private reveal.

<a id="planned-match-formats-2026-12-29"></a>

### Match formats

| Format | End condition | Points and placements |
| --- | --- | --- |
| Classic 500 | Play multiple rounds until a player has at least 500 points. | Each round winner adds opponents' remaining card values; rank by accumulated score. |
| Quick game | One round; the first player to empty their hand wins. | Round winner receives the remaining-card total and is ranked alone first; others follow their stored score. |
| Full podium | One continuous round until all players have emptied their hand or only the last player remains. Finished players are skipped; no re-deal. | Positions earn `N − rank` points. |

In Full podium, a final Skip, Draw Two or Wild Draw Four affects the next unfinished player. Reverse changes direction before choosing the next player. Finished players are not eligible to act. A quick-game winner remains first even when the score is tied at zero.

## Make 21

**Goal and players.** Get closer to 21 than the dealer without going over. 2–6 players; this is play-money blackjack, not real-money gambling.

**Setup and turn flow.** Everyone starts with 1,000 virtual chips. Each round, players bet 10–200 chips (up to their remaining stack); after all bets, the game deals two cards to each player and two to the dealer. The dealer's hole card stays hidden while players act. On your turn choose Hit or Stand. On a two-card hand with enough chips, you may Double (double the bet, take exactly one card and stand) or Split a matching-rank pair into two hands. After everyone finishes, the dealer reveals the hole card and draws until reaching 17 or busting. Dealer stands on all 17s, including soft 17. Aces count as 11 or 1 as needed; face cards count 10. A two-card 21 is a natural blackjack.

**Screens.** The shared host/TV shows the dealer's up-card, hidden-card marker, player chip totals, bets and statuses; hands are revealed at round end. The phone shows the player's own cards and total, bet control, and Hit/Stand/Double/Split actions with a short explanation of each. Other players' card identities remain hidden during play.

**Scoring and placement.** Chips are the score. A bust loses the bet. A normal win returns the bet plus an equal amount; a push returns the bet. A natural blackjack pays 3:2 plus return of the bet (the bonus uses whole-chip rounding). Dealer blackjack beats ordinary hands. After the configured rounds, players are ranked by chip total; a unique chip leader is the match winner, tied leaders share the top rank and no unique winner is recorded.

**Settings.** Rounds: 1, 3, 5 (default) or 10. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** If the betting timer expires, each player who has not bet is assigned a 50-chip bet (or zero if out of chips). If an action turn expires, the active hand stands. For an [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games) the host bets 50 or stands, even with the timer off. Seats are never removed automatically.

**Content.** A shuffled two-deck 104-card shoe; a fresh shoe is made when fewer than 20 cards remain. Virtual stacks begin at 1,000 chips per player.

**Status and limits.** Playable. **Built difference:** the build uses a two-deck shoe and 1,000-chip stacks; the older design did not lock those values. Split, double, natural blackjack, all-17 dealer stand, and play-money-only rules are implemented.

## Snap!

**Goal and players.** Claim the face-up pile when its top two cards have the same rank. 2–8 players.

**Setup and turn flow.** The game deals a shuffled standard 52-card deck one card at a time. When consecutive ranks match, everyone may tap SNAP! during the 2.2-second window. The first accepted claim takes the whole pile, which clears; dealing continues until the deck is exhausted or the final matching pile is claimed.

**Screens.** The shared board shows the current and previous card, pile size, deal progress, snap window and player scores. Phones show the top card, deck/pile counts, personal score and a large SNAP! button.

**Scoring and placement.** A successful snap scores the number of cards in the pile. The pile then resets. Highest total points at the end wins; equal totals share placement.

**Settings.** Deal speed: Fast (1.0s), Normal (1.5s, default) or Relaxed (2.2s). The 2.2-second snap window does not change.

**Timeouts and disconnects.** A missed snap window expires and dealing resumes; nobody gets the pile. A false snap is rejected without a penalty. There is no turn-based disconnect rule.

**Content.** One standard 52-card deck, four suits and thirteen ranks.

**Status and limits.** Playable. The configurable round limit in the older design was not built; this implementation plays through one deck.

## Bluff / Cheat

**Goal and players.** Be the first to empty your hand by claiming the current rank, honestly or as a bluff, and avoid being caught. 2–8 players.

**Setup and turn flow.** Shuffle and deal a standard 52-card deck as evenly as possible. The required rank advances from Ace through King. On your turn choose 1–4 cards from your private hand; they go face down into the center pile and are declared as the required rank. Other players have six seconds to call BLUFF. If nobody calls, the rank advances and the next player acts. If someone calls, the cards are revealed: if any card did not match the declared rank, the player who played them takes the whole pile; otherwise the caller takes it. After a call, rank advances and the next turn starts. A player wins only after their hand is empty and the final call window has passed without making them pick up the pile.

**Screens.** The shared host/TV shows target rank, player hand counts, pile size, last play and six-second call window, without showing cards. Each phone receives only its owner's hand, lets the player select up to four cards, and provides a BLUFF! button during another player's call window.

**Scoring and placement.** The winner has the fewest cards and is placed first. Remaining players sort by card count, with ties sharing rank. Game points are `52 − cards remaining` (0–52), not a one-point winner-only score.

**Settings.** None.

**Timeouts and disconnects.** The six-second call window ends automatically with no call. There is no timer for a player's ordinary turn. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped without playing any cards, and the next rank moves on as usual.

**Content.** One standard 52-card deck with four suits and thirteen ranks. No content pack.

**Status and limits.** Playable. **Built difference:** the build's point total is `52 − remaining hand size`, not the earlier one-point winner wording. No two-player quick mode is configured; the same rules run for all supported player counts.

## Sneak Peek

The owner chose this name and our own rules (2026-12-31) to avoid using a commercial card game's name. The game ID is `sneak-peek`. Points marked *(assumption)* were proposed during planning; the owner accepted them as written when the build started.

**Goal and players.** 2–8 players. Finish with the lowest card total, remembering cards you have seen only briefly.

**Setup and round flow.** Each player gets 4 face-down cards and looks at 2 of them once. *(assumption)* On your turn, do one of these:

- Draw from the deck, then swap it with one of your cards or discard it. Discarding a power card lets you use its power.
- Take the top discard and swap it with one of your cards.
- Call "last round" instead of drawing. Every other player takes one more turn, your cards are locked, and then all cards are revealed.

*(assumption)* Powers, used only when you discard a card drawn from the deck:

| Card | Power |
| --- | --- |
| 7, 8 | Peek at one of your own cards |
| 9, 10 | Peek at one of another player's cards |
| J, Q | Swap one of your cards with another player's, without looking |
| K | Look at any one card, then swap it with one of yours if you like |

*(assumption)* When the deck runs out, the discard pile (except its top card) is reshuffled. There is no out-of-turn matching in the first build.

**Screens.** Shared display: face-down hands, deck, discard top, whose turn it is and who called. Phone: your four positions and the turn choices. A peeked card shows for 5 seconds *(assumption)*, then hides. The phone never receives cards the player is not currently allowed to see.

**Scoring and placement.** *(assumption)* Card values: Joker 0, Ace 1, 2–10 their number, J/Q/K 10. A caller who does not have the single lowest total adds 10. Lowest total across the match wins; equal totals share rank. Platform points are `100 − round total` (not below 0), added over rounds.

**Settings.** Match length: 1 round (default), 3, 5, or until someone reaches 100. *(assumption)* Turn timer Off/30/60 seconds (default 30).

**Timeouts and disconnects.** *(assumption)* When the timer ends, the player draws and discards without using a power. A disconnected player does the same after 60 seconds even with the timer off, so the match never stalls. The host can press **Skip** to do it at once.

**Content.** One 52-card deck plus 2 jokers *(assumption)*. No content pack.

**Choices made while building.** The plan did not cover these, so the owner can still change them:

- The opening peek shows the bottom two cards when the player taps the button. Anyone who has not tapped is shown them after 30 seconds, and play starts.
- One card starts face up on the discard pile.
- The starting player moves on by one each round, and a finished round stays revealed for 10 seconds.
- After "last round", the caller's cards cannot be looked at or swapped by anyone else.
- One turn timer covers the whole turn, including a power. If it ends while a power is waiting, the power is skipped.
- A match tied for the lowest total ends in a draw.

**Status and limits.** Playable; on beta with unit tests, and the v16 migration is applied to testdb. It has not been played on real devices.

## Call Break

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Say how many tricks you will win, then win at least that many. Exactly 4 players, each for themselves. A fifth player must switch to watching before the game starts.

**Setup and turn flow.** Each player gets 13 cards from one 52-card deck. The cards are dealt again if anyone has no spade, or no J, Q, K or A. Each player calls 1–13. The player after the dealer leads, and the winner of each trick leads the next. The dealer changes every deal.

- Follow the suit that was led, and beat the winning card if you can.
- If you cannot follow, play a spade that wins if you have one. Otherwise play anything.
- The highest spade wins the trick; with no spade, the highest card of the suit led wins.

**Screens.** The shared display shows the table in 3D or 2D, the trick, the calls and the tricks won. Phones show the private hand and light up only the cards that may be played.

**Scoring and placement.** Meeting a call scores the call plus 0.1 for each extra trick. Missing it takes the call away. The highest total wins; equal totals share rank. Totals are kept in tenths as whole numbers, and saved points are never below 0.

**Settings.** Deals 3/5 (default 5); turn timer Off/30/60 seconds (default 30).

**Timeouts and disconnects.** The host calls 1, or plays the lowest card that is allowed.

**Content.** One standard deck. There are no computer players.
