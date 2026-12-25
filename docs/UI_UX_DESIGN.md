# UI and UX design

**Status:** Agreed screen behavior and proposed design tokens; the partial
implementation has not been visually tested. The build is in progress.

## Theme and accessibility

Dark party theme; never communicate card color or status with color alone.

| Token | Value | Use |
| --- | --- | --- |
| `background` | `#101321` | Page background |
| `surface` | `#1C2235` | Panels and cards |
| `text` | `#FFFFFF` | Main text |
| `muted` | `#D1D8E8` | Secondary text |
| `accent` | `#FFE082` | Focus and primary emphasis on dark surfaces |
| `border-subtle` | `#343C55` | Decorative panel borders, not essential indicators |
| `border-control` | `#8791AB` | Control boundaries and other essential borders |
| `red` | `#B71C1C` | Red card, circle symbol |
| `yellow` | `#FFE082` | Yellow card, triangle symbol |
| `green` | `#1B5E20` | Green card, square symbol |
| `blue` | `#0D47A1` | Blue card, diamond symbol |

Use white text on red, green and blue cards; dark `#101321` text on yellow.
Verify final rendered contrast: at least 4.5:1 for normal text, 3:1 for large
text and essential controls/indicators against adjacent colors. Give each card
a color name and shape in addition to its number or action symbol. Validate
contrast with actual overlays and disabled styling, not just token values.

Use locally bundled Nunito for body text and controls, and Fredoka for the
brand, headings, game titles and countdowns, with system sans-serif fallbacks.
Use bold Nunito for buttons and names. Keep room codes monospaced for clarity.
Both fonts use the SIL Open Font License; their license files are bundled
alongside them.
Proposed mobile type scale: body 16 px, secondary 14 px, headings 24/32 px,
and prominent page headings 40 px; never shrink essential controls to fit.
TV scale at 1920x1080: body at least 32 px, headings 48-64 px, room code
96 px or larger. Scale with viewport while retaining the hierarchy; verify
legibility from across a room on a real TV.

Approved spacing scale: 4, 8, 12, 16, 24, 32, 48, 64 and 96 px. Use
responsive spacing where needed, while retaining the TV safe margin.

Use 12 px corners for controls and notices, 16 px for cards, and fully rounded
status badges. Keep surfaces flat without decorative shadows.

Use Lucide icons for suitable actions alongside visible text labels. Hide
decorative icons from screen readers; preserve the distinct card-color shapes.

Interactive targets are at least 44x44 CSS px with spacing; show keyboard
focus, descriptive accessible names, screen-reader status announcements and
full keyboard operation. Do not rely on hover, gestures, animation or sound.
Respect reduced motion. Modals trap focus, return it on close and explain
required choices. Announce status changes without repeatedly interrupting.

## `/` - home

- Present Yayplay, a clear **Host on TV** action to `/host`, and **Join a
  room** to `/join`.
- Explain that all devices need internet and that no login is required.
- Show Color Clash and the named locked games in the
  [product requirements](PRD.md#v1-functional-requirements); locked items are
  labeled Coming Soon and cannot start a game.

## `/host` - shared TV/laptop

- Optimize for landscape 16:9 with at least 5% safe margin on each side for
  TV overscan. Keep essential information out of that margin; test 1080p and
  smaller laptop windows.
- Lobby: show `XXX - XXX` in large type, a high-contrast QR and a short manual
  join instruction; show player names, connection status, selection and a
  clearly enabled/disabled Start control with a reason. QR uses the deployed
  origin and the unformatted code in `/join/<CODE>`. Offer an optional turn
  timer, off by default, with 30-, 60- and 90-second choices.
- Game: prioritize tabletop and discard, with active player, direction, color,
  card counts and connection status legible as overlays. Never show hands.
  Show call countdown, winner and tied standings. Provide a host-only End Game
  control that returns to the lobby without a winner.
- If 3D is unavailable, explain the failure and show a readable, usable 2D
  board rather than stopping the game.
- Connection and unrecoverable host-state errors remain visible; avoid an
  indefinite spinner or a false claim of recovery.

## `/join` and `/join/:code` - phone and spectator

- Portrait-first layout; allow ordinary vertical scrolling, safe-area insets,
  zoom and a visible keyboard. Put frequent actions within thumb reach without
  obscuring the hand or system navigation.
- `/join` asks for the six-character code, required display name and avatar
  color. `/join/:code` pre-fills the normalized code; both let the visitor
  choose player or spectator and explicitly join. Uppercase and strip invalid
  code characters. Show invalid, full, expired and network errors inline,
  preserving input where safe; distinguish duplicate names on screen. Phone
  session errors remain visible until the player dismisses them or retries
  joining; dismissing one does not hide other current status or errors.
- Present the alphanumeric room code as six visual slots backed by one
  accessible text input. Keep it visible alongside a link-style "Join via QR
  Code" action that opens the scanner. Show camera permission, preview,
  invalid-code and error states, and a cancel control.
  Stop the camera after a scan, cancellation, page exit or backgrounding.
  Present player and spectator as a radio group.
- Lobby shows the room, player list and connection state. The spectator view
  shows public game information, no hand and no gameplay controls. Spectators
  can request or withdraw a next-game player seat and see their queue state.
- The player view uses the [CardHandPad](GAME_DESIGN_COLOR_CLASH.md#phone-cardhandpad):
  state banner, touchable cards, legal draw, call button, color picker
  and explicit pending/rejected/reconnecting states.

## Lobby and registry states

Color Clash has available, selected, loading and start-disabled states. Show
the player-count requirement when starting is unavailable. Each named future
game is locked, labeled **Coming Soon**, and is not a link or clickable
action; do not make color the only lock cue. Errors and disconnected players
must remain understandable to screen readers and from the TV viewing distance.
