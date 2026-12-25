# Color Clash rulebook

**Status:** Agreed v1 rules; local rule tests and a hosted multiplayer game
through a winner have passed, but broader release verification remains. This is
an original party-game ruleset, not a claim of official UNO rules. The build
is in progress.

## Deck and setup

For 2-10 players, use 108 uniquely identified cards:

- Each of red, yellow, green and blue has one 0, two each of 1-9, and two
  each of Skip, Reverse and Draw Two: 25 cards per color, 100 total.
- Four Wild and four Wild Draw Four cards have no printed color.

Shuffle the full deck, deal seven to each player, and reveal a **number** card
to start the discard pile. If the revealed card is an action or Wild, return it
to the draw pile, reshuffle and repeat. Choose the first player randomly; play
clockwise initially. Each player sees only their own hand; everyone sees
discard, active color, direction, turn and hand counts.

## Turn and card effects

On your turn, play one card matching the active color, the top card's number or
action kind, or play any Wild. A Wild does not match by kind for a colored
card. Alternatively, draw one card even if you have a playable card. Drawing
immediately ends the turn; the drawn card cannot be played on that turn.

| Card | Effect |
| --- | --- |
| Number | Advance to the next player. |
| Skip | Skip the next player. |
| Reverse | Reverse direction, then advance. With two players, it acts as Skip, so the same player plays again. |
| Draw Two | Next player draws two and loses their turn. |
| Wild | Choose the next active color, then advance. |
| Wild Draw Four | Always playable; choose the next active color. The next player draws four and loses their turn. No challenge. |

Draw penalties cannot be stacked or redirected. Choose a Wild's color on the
phone before submitting its play; the host does not play an unchosen Wild.
Draw-pile exhaustion can reduce a penalty only as described below. The host
applies each received action atomically before considering the next; card
effects wait for a last-card call when required.

## Call last card and finish

When a play leaves exactly one card, the host opens a five-second call window,
starting after any required Wild color choice. The turn transition and any
card effect wait during the window. The player presses **Call Last Card!**;
the host accepts it only while that window is open. If accepted, continue
immediately. Otherwise the player draws two at expiry, then the original card
effect resolves. No other player calls on their behalf. The window uses host
time and a received action, not the phone's clock; show the deadline and
connection state. A last-card penalty itself does not open a new call window.

Playing the final card wins. Complete any Wild color choice and action-card
effect first, then end the game; no call is needed when going from one to zero.
Show the winner on the podium and the other players ordered by remaining card
count, with equal counts tied. There is no multi-round scoring in v1.

## Edge cases and recovery

- **Empty draw pile:** Preserve the top discard and its active color; shuffle
  all other discards into a new draw pile. If none are available, draw as many
  as possible. A normal draw of zero ends the turn; a draw penalty still skips
  its target even if fewer than the required cards exist.
- **Disconnect:** Preserve the player's seat and hand. A disconnected player
  whose turn is pending gets 60 seconds from turn start or disconnect,
  whichever is later, then is auto-skipped. If all players are disconnected,
  pause disconnect timeouts until at least one returns. A last-card call
  window is not extended by disconnect: expiry applies the normal penalty.
- **Optional turn timer:** Before each game, the host may select 30, 60 or 90
  seconds; it is off by default. Expiry skips the player without drawing.
  Pause that player's timer during a disconnect and resume its remaining time
  on reconnect; use the separate disconnect timeout while disconnected. If
  the timer expires while a Wild picker is open, close it without a play.
- **Join or leave mid-game:** New arrivals can spectate, but cannot take a
  seat until the next game. A player who leaves retains their current-game
  seat and is treated as disconnected; returning requires the same session.
- **Simultaneous taps:** Process by host receive order, one at a time; validate
  each against the current state and reject stale/illegal actions. Retries with
  the same action ID cannot play or draw twice.
- **Phone refresh:** Reconnect to the same seat only if the stored anonymous
  session remains valid; request new public and private snapshots. A lost
  session cannot reclaim a seat in v1.
- **Host refresh/close:** All game state is lost, even if the room reservation
  has not expired. When page loss or expiry is established, tell participants
  the game cannot resume; create a new room and game. Until then, show that the
  host is unreachable: a transient interruption without page loss can recover.
- **Host ends game:** Return everyone to the lobby without declaring a winner;
  apply the lobby seat and queue rules in [PRD.md](PRD.md).

## TV scene

- A circular tabletop frames a spinning discard pile; the top card remains
  clearly readable. A glow ring and a label/symbol show the active color.
- A direction indicator shows clockwise/counterclockwise flow. Avatars show
  names, connection status, turn and card counts, never hidden card faces.
- Short particle bursts and restrained camera shake mark Draw Two, Wild Draw
  Four, Reverse and a win. Reduced-motion mode removes shake and limits
  animation. If WebGL fails, show a warning and a usable 2D game board.
- Show turn, last-card countdown, disconnection and winner/standings as readable
  UI overlays; the game must remain understandable without motion or 3D.

## Phone CardHandPad

- Portrait hand with large, individually labeled card controls; highlight
  playable cards and dim unplayable cards without hiding their labels.
  Accessibility and target sizes follow [UI_UX_DESIGN.md](UI_UX_DESIGN.md).
- Turn-status banner identifies whose turn it is, pending actions and errors.
  Draw appears when legal and ends the turn; prevent repeat taps while pending.
- A Wild opens a color-picker modal with named and symbol-marked options. Do
  not advance locally until the host confirms. Expose a clear call button and
  countdown during the last-card window.
- On disconnect or stale state, disable actions and explain reconnect status.
  Reveal the latest hand only on the owning phone.
