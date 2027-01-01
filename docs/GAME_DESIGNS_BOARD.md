# Board games

This document describes board games registered in the app. The [catalogue and shared rules](GAME_DESIGNS.md) define availability and platform behavior. Player ranges and settings below match `src/games/registry.ts`; built-game rules are verified against each game's logic and views. A game marked **Planned** is not in the app yet.

## Four in a Row

**Goal and players.** Connect four of your discs in one horizontal, vertical or diagonal line. Exactly 2 players.

**Setup and turn flow.** The game starts with an empty 7-column by 6-row board. Players alternate turns, dropping one disc into a column that is not full. In a series, a won board clears immediately for the next round; first to the required majority wins the match. A full board with no line is a draw.

**Screens.** The shared host/TV board shows the falling discs, winning line, active player, round and match wins. The 2D version is a flat 7×6 board. The phone shows the live board; each column is one large button, and full columns are disabled.

**Scoring and placement.** In Best of 1, a win gives 500 points and a draw gives both players first place with 0 points. In Best of 3/5, placement follows the match winner; points are the number of boards won (not 500 per round). A drawn board adds no win.

**Settings.** Match series: Best of 1 (default), 3 or 5. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped and the other player gets the next turn. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped the same way, even with the timer off.

**Content.** One 7×6 board; no prompt deck.

**Status and limits.** Playable. **Built difference:** series score records round wins (and resets the board immediately), rather than awarding 500 points per round as the old short design suggested. A single-board draw is a tied first place.

## Dots and Boxes

**Goal and players.** Claim more boxes than the other players by drawing their fourth edge. 2–4 players.

**Setup and turn flow.** Choose a square grid of boxes, then players take turns drawing one unclaimed horizontal or vertical edge. A completed box belongs to the player who drew its last edge and grants another turn. If no box is completed, play moves to the next player. The game ends when every box is claimed.

**Screens.** The shared board shows the grid, colored edges, box owners, box totals and active player. Each phone shows the same compact tappable grid, highlights claimed ownership, and shows that player's box count.

**Scoring and placement.** One point per box owned; the final box counts are the points. Highest box count wins; equal counts share a placement. Points equal the box count.

**Settings.** Grid: 3×3, 4×4 (default) or 5×5 boxes. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** At the selected turn deadline, the game draws a random still-open edge for the active player; boxes completed by that edge count for them and may earn another turn. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games) gets the same random edge, even with the timer off.

**Content.** Procedural grid and edges; no external content deck.

**Status and limits.** Playable. Timeout behavior is random-edge placement, as specified in the accepted design. A disconnected player is never eliminated.

## Noughts and Crosses

**Goal and players.** Make a row, column or diagonal of three marks. Exactly 2 players.

**Setup and turn flow.** X and O alternate claiming empty cells on a 3×3 grid. A round ends when someone makes three in a row or the board fills. For a multi-round series, the winning line or draw stays visible for four seconds, then the board clears and the starting player alternates. A move during that pause is rejected.

**Screens.** The host/TV shows the 3D tiles and X/O marks, round score, current player and a winning-line highlight; the 2D version is a flat grid. The phone shows a labeled 3×3 set of buttons and the same four-second round pause.

**Scoring and placement.** In Best of 1, the winner gets 1 point; a drawn game gives each player 1 point and a shared first place. In Best of 3/5, match placement follows who reaches the required majority and points are round wins.

**Settings.** Match series: Best of 1 (default), 3 or 5. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn passes to the other player. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn passes the same way, even with the timer off.

**Content.** One 3×3 board; no prompt deck.

**Status and limits.** Playable. This matches the planned series, timer and draw scoring. Physical-device and hosted multi-device acceptance remain separate release checks.

## Snakes and Ladders

**Goal and players.** Race from square 1 to square 100. 2–6 players.

**Setup and turn flow.** Each player starts on square 1. On your turn roll one six-sided die and move forward. Landing on a ladder climbs to its top; landing on a snake slides to its tail. You need an exact roll to reach 100; an overshoot leaves you in place. With 2 players the first to 100 ends the game. With 3–6, record finish order and keep playing until only one player has not finished.

**Screens.** The host/TV shows a 10×10 board, tokens, preset snakes and ladders, last roll, standings and a 3D die. The 2D version is a flat board with the same snakes and ladders. The phone shows that flat board, the player's square, how far is left, the die and the Roll button.

**Scoring and placement.** Finish order determines placement. In a multi-player race, players not yet at 100 are ordered by current square. Only the winner receives 1 point; others receive 0.

**Settings.** Board preset: Classic 10×10 (default), Turbo Climbers or Snake Gauntlet. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped. Finished players are skipped on later turns. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped even with the timer off.

**Content.** Three built-in board presets, each with fixed ladder and snake start/end squares. They are data in `src/games/snakes-and-ladders/logic.ts`, not a downloadable prompt pack.

**Status and limits.** Playable. Exact-roll finish and 2-player versus 3–6-player end conditions are implemented. Disconnecting does not change the ranking.

## Battleships

**Goal and players.** Sink the other fleets and be the last fleet with any unhit ship cells. 2–6 players.

**Setup and turn flow.** Every player first places a private fleet on their own 7×7 grid: choose a direction and tap a starting square for each ship, or press **Place randomly**, then **Lock in fleet**. Ships may touch but not overlap. After 60 seconds, any fleet not locked in is placed at random (an unsent draft is discarded). Players then take turns choosing an active opponent and a square they have not fired at. A hit leaves the shooter in control for another shot; a miss passes to the next active player. A fleet is eliminated when all of its ship cells have been hit. Play ends with one survivor.

**Screens.** The shared host/TV board shows each fleet's remaining and total ship cells and all public hits/misses, never unhit ship positions. A player's phone shows the placing grid first, then a target grid for an opponent plus a private miniature of their own fleet and incoming shots. The shared board shows who is ready while fleets are placed.

**Scoring and placement.** The winner earns 100 points. Each other player earns 10 points per unhit ship cell remaining. Players are ranked by remaining intact ship cells; equal counts share a placement.

**Settings.** Fleet preset: Fast `[3,2,2]`, Classic `[4,3,2,2]` (default), Heavy `[4,3,3,2,2]` or Asymmetric `[5,3,2,1]`. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn passes to the next non-eliminated player. For an [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games), the host places their fleet at random while placing, or passes their turn in battle.

**Content.** Four fleet-size lists. The lists specify ship lengths, not hand-authored fleet layouts.

**Status and limits.** Playable. Manual placement is built, tested and on `beta`; it has not been played on real devices. The public board deliberately hides intact ship locations.

## Ludo Blitz

**Goal and players.** Move every token from the yard around the track and into its home lane. 2–4 players.

**Setup and turn flow.** The default Blitz mode gives each player two tokens; Classic gives four. Roll a six to bring a token out of the yard. Select one legal token to move. Rolling a six, capturing an opponent or reaching home grants another turn, unless all your tokens are home. Three consecutive sixes forfeit the turn. Star tiles and home lanes are safe. A token must reach home on an exact roll. First-to-finish ends when a player gets every token home; Full podium continues until one non-finished, non-quit player remains.

**Screens.** The host/TV shows a 3D cross-shaped board, colored pieces, distinct seat shapes, turn and roll, home counts and notices. The 2D version is a flat board with the yards, track, safe stars, home columns and every token. The phone shows that flat board, the die and the Roll button; after a roll, one button per token appears, enabled only for legal moves.

**Scoring and placement.** First-to-finish awards 1 point to the winner and 0 to others. Full podium awards `player count − rank` points; voluntary leavers are disqualified and receive 0. Finished players rank by finish order; remaining players are ordered by total token progress, then disqualified players.

**Settings.** Mode: Blitz (2 tokens, default) or Classic (4). Finish: First to finish (default) or Full podium. Turn timer: Off (default), 30 or 60 seconds.

**Timeouts and disconnects.** A timed-out turn is skipped. A voluntary `Leave match` action disqualifies the player; a temporary disconnect alone does not. An [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games)'s turn is skipped, even with the timer off. If everyone but one player finishes or leaves, the game ends.

**Content.** One fixed 52-square outer route, four home lanes and safe-square map; no random prompt content.

**Status and limits.** Playable. **Built difference:** First-to-finish points are 1/0 and Full podium uses `N − rank`, as the logic implements; these are not normalized to the points of other games. There is no bot opponent, and a disconnected player is not eliminated.

## City Maharaja

**Built in the feature branch; beta migration and merge pending.** The owner approved these rules on 2027-01-02. The build uses the final ₹1,20,000 economy, Friendly/Risky Khabar packs, seat-owned assets, timed debt and trades, and 3D/2D screens.

**Goal and players.** Travel around India, buy cities, collect rent and finish the richest. 2–6 players. All money is pretend.

**Setup and turn flow.** Each player starts with ₹1,20,000. The first player is picked at random. On your turn:

1. Roll two dice and move. Doubles give no extra turn. Passing or landing on Start pays ₹15,000.
2. Settle the space: buy it, pay rent or a bill, or follow a Khabar card. A place you do not buy stays for sale; there are no auctions.
3. Build, sell or offer a trade if you want to, then end the turn.

**Board.** 28 spaces in one loop, 10 wide and 6 high. The four special stops are ordinary spaces, not corner squares.

| Spaces | In order |
| --- | --- |
| 1–7 | **Start**; Shillong ₹5,000; Khabar; Shimla ₹7,000; Auto Stand ₹15,000; Varanasi ₹9,000; Kolkata ₹11,000 |
| 8–14 | **Monsoon Jam**; Mysuru ₹13,000; Udaipur ₹13,000; Khabar; Jaipur ₹15,000; Local Train ₹15,000; Toll Plaza (pay ₹10,000) |
| 15–21 | **Chai Break**; Kochi ₹17,000; Goa ₹17,000; Khabar; Chennai ₹19,000; Ferry ₹15,000; Electricity Bill (pay ₹15,000) |
| 22–28 | **Mela**; Hyderabad ₹22,000; Bengaluru ₹24,000; Khabar; Airport ₹15,000; Delhi ₹28,000; Mumbai ₹32,000 |

- **Showing money:** phones show full amounts with Indian commas, such as ₹15,000. The boards use short forms, such as ₹15K and ₹1.2L, so they fit.
- **Monsoon Jam:** on your next turn, miss it or pay ₹5,000 to roll. **Chai Break:** rest. **Mela:** collect ₹5,000.
- **City sets:** Hills (Shillong, Shimla), Rivers (Varanasi, Kolkata), Royal (Mysuru, Udaipur, Jaipur), Coast (Kochi, Goa, Chennai), Tech (Hyderabad, Bengaluru), Metro (Delhi, Mumbai).
- Prices are for game balance, not a ranking of cities.

**Rent and building.**

| City rent | Share of the price | Jaipur (₹15,000) |
| --- | ---: | ---: |
| City alone | 8% | ₹1,200 |
| Full set, no buildings | 16% | ₹2,400 |
| 1 building: Chai Stall | 40% | ₹6,000 |
| 2 buildings: Dhaba | 90% | ₹13,500 |
| 3 buildings: Haveli | 150% | ₹22,500 |

Each building costs half the city's price. Building needs the full set, and levels in a set may differ by at most one. Transport rent is ₹3,000, ₹6,000, ₹12,000 or ₹20,000 for owning 1, 2, 3 or 4.

**Selling and debt.** The bank pays half price, rounded down. A set's buildings must be sold, evenly, before any of its cities. A player who cannot pay has 60 seconds to sell; then the host sells the cheapest things first, buildings before places. If that is still not enough, the creditor gets all the money raised, the places go back on sale and the player is out.

**Trades.** On your turn you can make up to two offers. Each side can give up to 3 places and some money. The other player has 30 seconds, and no answer means no. A city cannot be traded while its set has buildings.

**Khabar cards.** The host picks a Friendly or Risky mix in the lobby. Each mix has 16 cards, shuffled and reused. They avoid politics, religion, real people and brands.

| Type | In both mixes | Friendly only | Risky only |
| --- | --- | --- | --- |
| Gain | Wedding-season orders ₹10,000; film crew rents your place ₹9,000; mango harvest ₹8,000; food stall goes viral ₹7,000; festival sale ₹6,000; birthday, ₹1,000 from each player | Gully cricket win ₹5,000; clever jugaad saves ₹4,000 | — |
| Pay | Cousin's wedding gift ₹10,000; generator for a power cut ₹5,000; scooter breaks down ₹3,000; monsoon repairs ₹2,500 per building; chai party for everyone, ₹1,000 to each player | — | Cricket ball breaks a neighbour's window ₹6,000; phone falls in the water ₹4,000 |
| Move | Long weekend in Goa; catch the next transport; stuck in Monsoon Jam | — | — |
| Total | 14 cards | 8 gain, 5 pay, 3 move | 6 gain, 7 pay, 3 move |

A card that moves money between players takes only what a player has, so it never starts a debt to several people.

**Screens.** The shared display shows the board, tokens, dice, owners, buildings, round number and each player's wealth. The 3D version puts the board on the shared table with moving pawns, two tumbling dice and small stall, dhaba and haveli models. The 2D version is a flat board showing the same game. Owners have a shape or letter as well as a colour. Phones have three tabs: **Turn** (a small flat board, the current space and the buttons), **My places** (build and sell) and **Trade**.

**Scoring and placement.** The game ends after the chosen number of full rounds, or when one player is left. Wealth is money, plus the price of places owned, plus what was spent on standing buildings. The most wealth wins and is crowned City Maharaja; equal wealth shares rank. Players who went out rank below everyone else, latest out first. Points equal wealth, or 0 for a player who is out.

**Settings.** Length 12/20/30 rounds (default 20); turn timer Off/30/60/90 seconds (default 60); Khabar cards Friendly/Risky (default Friendly).

**Timeouts and disconnects.** When the turn timer runs out, or for an [away player](GAME_DESIGNS.md#shared-rules-for-the-built-games), the host rolls if needed, pays what is owed, declines the purchase and ends the turn. An away player declines trades. Nobody is removed for disconnecting.

**Content.** One board and 18 cards, all original; each mix uses 16 of them. No auctions or mortgages in the first version.

**Status and limits.** Built locally. Both Khabar mixes and all player counts are covered by 5,000 automatic ending-game tests; real-device play and the owner’s balance review remain open. The name still needs a trademark register search.

## Carrom

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Flick the striker to pocket coins and score the most points. 2–4 players, each for themselves. This is the points game; classic black against white, and pairs, may come later.

| Coin | Number | Points |
| --- | ---: | ---: |
| Black | 9 | 10 |
| White | 9 | 20 |
| Queen | 1 | 50 |

**Setup and turn flow.** Coins start in the centre, and each player has one side of the board. Slide the striker along your line, aim, set the power and shoot. Pocketing a coin gives another shot; missing ends the turn.

- **Queen.** After pocketing her, pocket another coin on the same shot or your next one. Otherwise she returns to the centre. If no other coin is left, she counts at once.
- **Foul.** Pocketing the striker ends the turn. Coins pocketed on that shot, and one coin you already had, return to the centre.
- **End.** The board is clear, or everyone has used their turns.

**Screens.** The shared display shows a 3D wooden board with sliding coins, or a flat 2D board. Each phone turns the flat board so that the player's side is at the bottom, and uses the shared aim and power controls.

**Scoring and placement.** Points are the value of coins held. The highest total wins; equal totals share rank.

**Settings.** Turns each 8/12/20 (default 12); aiming line On/Off (default On).

**Timeouts and disconnects.** 30 seconds a shot, then the turn passes. An away player's turn is skipped.

**Content.** One board. The host works out each shot and sends the paths, which other screens replay.

## Liar's Dice

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Bluff about hidden dice and be the last player with any left. 2–6 players.

**Setup and turn flow.** Everyone rolls their dice in secret. The first player is random; later rounds start with whoever lost a die, or the next player if they are out. On your turn, raise the bid or call **Liar!** A raise is more dice of any number, or the same count of a higher number. A bid cannot be more than all the dice in play. After a call, all dice show for 6 seconds. If the bid was true the caller loses a die; otherwise the bidder does.

**Ones.** With the setting on, 1s count as any number and bids use 2–6 only.

**Screens.** The shared display shows 3D cups and dice, or a flat 2D version, with the bid and how many dice each player has. Phones show only the player's own dice.

**Scoring and placement.** 1 point for each player outlasted. The last player with dice wins.

**Settings.** Dice each 3/5 (default 3); 1s count as any number On/Off (default On); turn timer Off/30/60 seconds (default 30).

**Timeouts and disconnects.** The host makes the smallest possible raise, or calls Liar if no raise is possible.

**Content.** None.

## Five Dice

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Roll the best combinations and fill the score sheet. 2–8 players.

**Setup and round flow.** There are 12 rounds and everyone plays at the same time. Roll five dice up to 3 times, keeping any you like, then fill one open box. A box can be filled with 0. The round moves on when everyone is done or time runs out.

| Box | Score |
| --- | --- |
| Ones to Sixes (6 boxes) | Total of that number |
| Four the Same | Total of those four dice |
| Full House (3 + 2) | Total of all dice |
| Small Straight (1–5), Big Straight (2–6) | 30 each |
| Five the Same | 50 |
| Anything | Total of all dice |

Five of one number is not a Full House.

**Screens.** The shared display shows the 3D dice of whoever just finished, or a flat 2D version, and the running totals. Phones show the player's dice and score sheet.

**Scoring and placement.** The highest total wins; equal totals share rank.

**Settings.** Seconds a round 30/45/60 (default 45).

**Timeouts and disconnects.** The host fills the open box that scores most. If nothing scores, it puts 0 in the lowest-value open box.

**Content.** None. The host rolls the dice.

## Railway Routes

**Planned, not built.** Rules approved on 2027-01-02. See the [build plan](IMPLEMENTATION_PLAN.md#next-14-games).

**Goal and players.** Claim railway tracks between Indian cities and finish secret journeys. 2–5 players.

**Setup and turn flow.** Each player gets 28 carriages (18 in Short), 4 cards and 3 secret journeys, and keeps at least 2 journeys. On your turn do one thing:

- draw 2 cards, from the 5 face up or the pile. Taking a face-up "any colour" card counts as both;
- claim a track by playing that many cards of its colour; or
- take 3 new journeys and keep at least 1.

When someone has 2 or fewer carriages, every player, including them, gets one more turn.

**Cards and board.** 7 colours with 12 cards each, plus 12 "any colour" cards. About 40 tracks, each 1–5 carriages long, join 24 cities: Delhi, Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad, Jaipur, Ahmedabad, Pune, Goa, Kochi, Lucknow, Varanasi, Patna, Bhopal, Nagpur, Bhubaneswar, Visakhapatnam, Guwahati, Amritsar, Chandigarh, Udaipur, Madurai and Surat. One player owns each track. The board is a railway-style diagram without an outline of India.

**Screens.** The shared display shows the 3D or flat 2D board, tracks, carriages left and public scores. Phones show the private cards and journeys, a small board, and only the tracks the player can claim now.

**Scoring and placement.** Tracks of length 1–5 score 1, 3, 5, 8 or 12. A finished journey adds its 4–18 points; an unfinished one takes them away. The longest unbroken line adds 10, shared in full by ties. The highest total wins; equal totals share rank.

**Settings.** Game Short/Full (default Full); turn timer Off/60/90 seconds (default 60).

**Timeouts and disconnects.** The host draws 2 cards from the pile.

**Content.** One original board and its journey cards. The rules text, layout, names and art must be our own.
