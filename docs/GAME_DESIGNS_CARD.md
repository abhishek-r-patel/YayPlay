# YayPlay card-game designs

This document owns the detailed specifications for card games. The catalogue
status and shared contracts remain in [GAME_DESIGNS.md](GAME_DESIGNS.md).
Only yUno is playable; the other card titles are Coming Soon.

## Original card-game lineage

The original app design named its UNO-style first playable game **Color Clash
Cards** and specified 2–10 players. That concept is now represented by
[yUno](#yuno), not as a second playable card game. The app's reference
catalogue separately defines **Colour Clash** as a 2–8-player word-and-colour
reaction game in [GAME_DESIGNS_PARTY.md](GAME_DESIGNS_PARTY.md#colour-clash).
Keep these names and mechanics separate to avoid merging two different
products.

## Snap!

- **Objective:** Claim the pile first when the two face-up cards have the same
  rank.
- **Setup and play:** Deal through a shuffled standard deck. A match opens a
  2.2-second claim window. The first valid claim takes the pile; later claims
  for that pile are rejected.
- **Screens:** The shared display shows the current and previous cards, pile
  size and latest claim; players get one prominent Snap control.
- **Scoring:** A successful claimant receives points equal to the pile size;
  the pile then resets to zero. A tap without a match has no penalty.
- **End and edge cases:** End when the deck runs out or the configured round
  limit is reached. Resolve simultaneous claims atomically so only one player
  wins a pile.
- **Locked build plan (2026-12-30, planning only):** Standard 52-card deck,
  2–8 players, `2.2s` claim window on rank match, auto-deal speed selector
  (`Fast 1.0s / Normal 1.5s / Relaxed 2.2s`), no false-snap penalty, first
  valid claim wins pile size.

## Bluff / Cheat

- **Objective:** Be the first player to empty your hand by playing cards face
  down and catching opponents who lie.
- **Setup and play (locked 2026-12-30, planning only):** 2–8 players (3–8
  standard, 2-player quick mode allowed). Standard 52-card deck dealt as evenly
  as possible into private phone hands. The required declared rank rotates
  `A → 2 → … → K`. On your turn, play `1–4` cards face down claiming they are
  the current rank. Any other player has a **6-second window** to tap
  **BLUFF!** — if any played card doesn't match, the liar picks up the entire
  center pile; if all match, the caller picks up the pile.
- **Screens:** Shared 3D tabletop shows the rotating rank, face-down center
  pile count, player card counts, and `6s` BLUFF! countdown with dramatic flip
  reveal. Phones show each player's private hand and a prominent **BLUFF!**
  button during opponents' plays.
- **Scoring:** First player to empty their hand (and survive any final bluff
  call) wins (`1`; remaining players ranked by fewest cards left).

## Make 21

- **Objective:** Beat the dealer without going over 21.
- **Setup and play:** Each player and the dealer start with two cards. Players
  choose Hit or Stick; after all players stick or bust, the dealer draws until
  reaching 17 or busting. Number cards count at face value, J/Q/K count as 10,
  and an ace counts as 11 or 1 where needed.
- **Screens:** The shared display shows the dealer's hand and every player's
  total/status; each player sees their own cards, total and Hit/Stick controls.
- **Scoring:** A bust scores `0`. If the dealer busts, or a player's total is
  greater than the dealer's without busting, score the player's total.
  Otherwise (including a tie), score `0`.
- **End and edge cases:** Settle the hand once after the dealer's turn.
- **Locked build plan (2026-12-29, planning only — real-life Blackjack, no real money):**
  2–6 players using **virtual play-money chips** only (no real-money gambling).
  Full core casino rules: standard 52-card deck(s), 2 cards each plus dealer
  up-card and hidden hole card, **Natural Blackjack (3:2)**, **Hit**,
  **Stand**, **Double Down**, **Split** (pairs), **dealer stands on all 17s**
  (including soft 17), **no Insurance**, and push returns bet. Keep player
  cards private on phones during play and reveal on showdown; keep dealer hole
  card hidden until dealer turn. Render with a **Three.js 3D tabletop scene**
  plus a physical CSS-3D fallback. Record completed matches in room standings
  / Hall of Fame via a new reviewed settlement migration.

## yUno

**Status:** The P01A UNO-based yUno rules, private challenge controls and
player seat recovery are deployed to beta. The v3 recovery migration is
applied to the disposable test database. One hosted round passed; full-match,
recovery and physical-device verification remain open. The canonical current rules are in
[yUno how to play](#yuno-how-to-play) below. yUno is the only playable game.

The live host owns rounds, scores, hands, DQ and all private challenge state in
memory. Public clients receive the board and aggregate information; each
player receives only their own hand. The sole reveal exception is a challenged
Wild Draw Four hand delivered only to the eligible challenger after a valid
challenge.

### TV scene

- **Target v2 (approved plan, not yet built):** Upgrade the circular Three.js
  tabletop to PBR walnut wood rim + procedural wool-felt
  `bumpMap`/`roughnessMap`, brass inlay ring, soft `PCFSoftShadowMap` shadows,
  warm tungsten key + rim lights, a **physical stacked draw deck**, and a
  **crooked discard pile** where tossed cards land with spring physics. Match
  the tactile linen cardstock aesthetic of `yuno-3d.jpg`.
- **Current build:** A circular tabletop frames a spinning discard pile; keep
  the top card readable. yUno's artwork appears on the 3D discard; a ring and
  label/symbol show the active color.
- Card faces use the familiar red, yellow, blue and green colors, with black
  Wild cards. Player hands and the public card use the same palette in both
  3D and fallback views; labels and symbols (`● ◆ ■ ▲`) remain available
  independently of color.
- Use one 16:9 table stage with TV-safe typography (no sub-22px effective
  labels at `1920×1080`). Put the previous, current and next eligible
  players around the board, with the current name as the focal point. Names
  replace player-number labels. Show the previous player's latest confirmed
  card as a small visual beside that player; keep the completed-action text
  under the center card with the card name styled distinctly.
- Keep a compact top-bar `Join CODE` pill (expandable QR) and `Rules` control
  visible during play, and render only one `ThemeControl`.
- Show connection state with connected, disconnected and left/Disqualified
  icons that retain accessible labels. Compact roster chips show name, public
  card count and score, using the player's selected owner avatar inside a
  raised tactile token. Never show hidden card faces.
- Use a short card-deal/play entrance animation when the round or public
  discard changes. The animation does not imply an action before authoritative
  snapshots confirm it, and reduced motion removes it.
- Put a prominent red turn/decision countdown at the top of the active host
  view. Use the same timer for normal turns and Wild Draw Four decisions.
- Round and match completion use a compact winner heading and ranked standings
  card instead of an oversized message. Keep player/round context and the next
  action prominent.
- Use short particle bursts and restrained camera shake for Draw Two, Wild
  Draw Four, Reverse and a win. Reduced-motion mode removes camera shake and
  limits animation.
- If WebGL fails (or on constrained smart TVs), show a warning and a usable
  **physical CSS-3D tabletop fallback** (perspective-tilted felt mat, wooden
  rim, layered cardstock) rather than flat unstyled text. Turn,
  catch/challenge windows, disconnection and round standings remain readable
  without motion or WebGL.

### Phone CardHandPad

- **Target v2 (approved plan, not yet built):** Use a zero-scroll `100dvh`
  portrait controller layout during active play: slim top bar (`Key` drawer
  for recovery code, `Menu` drawer for rules/standings/sound/theme/sync/leave),
  visual **3D top discard card** in the center, and thumb-zone tilted fanned
  hand above pinned `Draw` / `Call!` / `Catch!` controls.
- Use a fanned hand with large, individually labeled card controls backed by a
  local Three.js scene, with usable tactile CSS-3D cards if loading or WebGL
  fails. Mark playable cards clearly and dim unplayable cards without hiding
  their labels.
- Show whose turn it is, pending actions and errors. Draw presents a separate
  play-or-keep choice when the drawn card is playable. Show turn and Wild Draw
  Four decision time remaining on the phone before the controls.
- A Wild opens a color-picker modal with named and symbol-marked options
  (`● ◆ ■ ▲`) and a Cancel control. Opening Wilds and draw-choice Wilds use
  the same accessible color choices. On laptops (`≥ 900px`), wire
  `ArrowLeft`/`ArrowRight`, `Enter`/`Space`, `D`, `C`, and `1`–`4` wild picker
  shortcuts. Show explicit accept/challenge, call/catch, DQ and recovery states.
- On disconnect or stale state, disable actions and explain reconnect status.
  Reveal the latest hand only to its owner. Accessibility and target sizes
  follow [UI_UX_DESIGN.md](UI_UX_DESIGN.md). Keep Catch available to eligible
  players during a Wild Draw Four challenge; it is separate from accept/challenge.

### yUno how to play

**Current local implementation.** This version is based on Mattel's
[108-card UNO Deluxe M2062 rules](https://service.mattel.com/instruction_sheets/M2062-Eng.pdf)
(reviewed 2026-12-27), using YayPlay's own wording and presentation. The
digital additions below are separately identified; do not imply endorsement
or affiliation. Hosted verification and migration application remain open.

1. **Start:** Two to ten players receive seven cards each. Select a dealer
   by drawing cards; number cards count at face value and symbols count as
   zero. Redraw tied highest cards until one dealer is selected. The player
   after the dealer starts unless the opening action changes that. The
   108-card deck has four colors, number cards, Skip, Reverse, Draw Two, Wild
   and Wild Draw Four.
2. **Take a turn:** Play a card matching the active color, number or action,
   or play a Wild. Alternatively draw one card, even if you could play. You
   may immediately play that drawn card if it matches; you cannot play a
   different card from your hand after drawing.
3. **Use action cards:** Skip makes the next player miss a turn; Reverse
   changes direction, acting as a skip with two players; Draw Two makes the
   next player draw two and miss a turn. A Wild chooses the next color.
   Draw penalties do not stack. Opening cards work as follows:

   | Opening card | What happens |
   | --- | --- |
   | Number | The player after the dealer plays first. |
   | Draw Two | That player draws two and misses the first turn. |
   | Skip | That player misses the first turn. |
   | Reverse | The dealer plays first and direction reverses. |
   | Wild | The player after the dealer chooses the color and plays first. |
   | Wild Draw Four | Return it to the deck and reveal a replacement. |

4. **Wild Draw Four:** It is legal only when the player has no card matching
   the active color. The next player may accept four cards and miss the turn,
   or challenge. On a correct challenge the player who played it draws four
   instead; on an incorrect challenge the challenger draws six and misses the
   turn. The chosen color stays in effect. The challenged player's hand is
   shown privately to the challenger, not to the public board or other
   players. The outcome takes effect immediately; the challenger can dismiss
   the private hand. After a correct challenge, the challenger takes the next
   turn. After an incorrect challenge or an accepted draw, play continues
   after the challenger as the skipped player.
5. **One card left:** Call last card when your play leaves one card. Another
   player can catch a missed call before the next player begins their turn;
   the player caught draws two. In YayPlay the opportunity closes when that
   player makes their first valid move. A missed call is not automatically
   penalized.
6. **Rounds and winning:** The first player to empty their hand wins the
   round. The winner scores the remaining players' cards: number cards at
   face value, colored action cards at 20 each, and Wilds at 50 each. Resolve
   a final Draw Two or Wild Draw Four before scoring. Keep playing rounds
   until someone reaches 500 points; the first to do so wins the game. The
   dealer passes clockwise to the next eligible player each round. Final
   standings order eligible players by total points, with equal totals tied
   and DQ separate. If the draw pile runs out, keep the top discard and
   reshuffle the others; if no cards remain available, draw as many as
   possible.
7. **YayPlay additions:** A Wild Draw Four decision times out after 60
   seconds and is treated as accepting the draw. Players who explicitly
   leave between rounds are disqualified (DQ); leaving during a round is
   treated as a disconnect and preserves the seat. A temporary disconnect
   alone is not DQ. If only one eligible player remains, that player wins by
   walkover; this win is room-only and excluded from future global rankings.
   Adding a new player requires the host to restart the game.
8. **Rejoining:** Keep the private eight-character seat-recovery code safe.
   While the room is open, it can reclaim the same seat after losing a tab
   session, including on another device. A name alone cannot recover a seat,
   and a code cannot undo a voluntary DQ. The recovery code is valid for one
   successful claim, then replaced. Five failed claims within ten minutes
   temporarily block further attempts for that new session.

The existing optional turn timer is a YayPlay addition, not an official UNO
rule. The in-app guide distinguishes it from the standard rules. The host
still owns the live game; a private challenge reveal is an explicit, limited
exception to ordinary hand privacy and cannot prevent the challenger from
retaining information they have seen.

### Planned match formats (2026-12-29)

Currently yUno implements **Classic 500** only (both in `yuno/logic.ts` and
in the `yay_settle_match_v3` SQL check). A planned host-selected **Match
format** setting alongside the turn timer will support three ways to finish:

| Match format | How a game finishes | Scoring |
| --- | --- | --- |
| **Classic 500** *(current)* | Multi-round; round winner scores opponents' remaining cards (0–9 face value, Skip/Reverse/Draw Two = 20, Wild/Wild Draw Four = 50). First to **500 points** wins. | Cumulative card points |
| **Quick game** *(planned)* | Single round; the first player to empty their hand wins immediately. | 1st place wins; remaining players ranked by cards/points left |
| **Full podium** *(planned)* | One continuous round (no re-deal between finishes) until only **1 player** still holds cards, so everyone earns a rank (`1st` to `Last`). | Position points (`N - rank`, e.g. 5 players: `4, 3, 2, 1, 0`) |

**Full podium rules:**
- **Continuous turn order (no re-deal):** Example with `A → B → C → D → E`:
  when **C** empties their hand, **C** locks in as **1st** and is skipped for
  the rest of the round; play continues directly from **D**. When **A**
  finishes next, **A** locks in as **2nd** and play continues directly from
  **B** (skipping both **C** and **A**). When only one player still holds
  cards, they automatically take **Last place** (`5th`) and the match ends.
- **Last-card effects:** If the outgoing player's last card is **Skip**,
  **Draw Two**, or **Wild Draw Four**, resolve the effect against the next
  active (unfinished) player. If it is **Reverse**, flip direction before
  selecting the next active player.
- **Finished-player view:** Players who have already finished remain in the
  match as spectators of the remaining battle, seeing a clear status badge
  (e.g., *"You finished 1st!"*) and the live podium-so-far.
- **Disconnect / leave / DQ:** A player who is disqualified or leaves
  permanently is assigned the lowest open rank (marked DQ) so the remaining
  active players can still complete the podium.
- **Room win & settlement:** 1st place earns the room win (`+1`). Implementing
  **Quick game** and **Full podium** requires a new reviewed settlement
  migration so `yay_settle_match_v3`'s `points >= 500` check applies only to
  **Classic 500** matches.
