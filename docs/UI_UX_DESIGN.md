# UI and UX design

This document describes the current app styling and screens, based on `src/platform/index.css`, `src/platform/App.tsx`, and the route components in `src/platform/pages/`. It is a description of implemented UI, not a list of proposed redesigns. The game-by-game display and controller behavior is in the [game design catalogue](GAME_DESIGNS.md).

## Design system

### Look and feel

YayPlay uses a tactile tabletop style: deep walnut, wool-felt green, warm brass and softly lit panels in dark mode; warm paper, green felt and oak-toned accents in light mode. Game pieces and board scenes add their own colors. The shared platform panels remain readable and calm so game information is the focus.

The current dark palette is the default when there is no saved choice. The app follows the device's color preference until the player selects Light or Dark. An explicit selection is stored in browser storage and applied through semantic CSS variables. If storage fails, the app keeps the chosen theme for the visit and shows a status message.

| Role | Walnut Dark | Sunlit Light |
| --- | --- | --- |
| Page background | `#13161B` | `#EFE9DC` |
| Primary panel | `#1B1F27` | `#FAF6EE` |
| Secondary panel | `#242A34` | `#EAE1D0` |
| Felt | `#1E282B` | `#2F5D4E` |
| Wood | `#5A3A24` | `#A8764A` |
| Brass | `#D9A441` | `#C28A20` |
| Main text | `#F5F2EB` | `#221E19` |
| Secondary text | `#B4B0A6` | `#5F584D` |
| Teal action | `#0FA695` | `#0B7F71` |
| Urgent coral | `#D4474D` | `#C83E44` |

Borders, shadows, text and action colors have companion CSS variables. Compatibility aliases exist in the stylesheet for older component rules; new styles should use the semantic tokens.

### Type, controls and motion

- Fredoka is used for headings, game titles and prominent labels. Nunito is used for body copy, forms and controls. Chakra Petch Bold marks room codes. These fonts are bundled locally with their license files; system sans-serif fallbacks are configured.
- The app uses rounded cards and panels, visible borders, and raised primary/secondary buttons. Most controls include text labels alongside Lucide icons; icons that add no information are hidden from assistive technology.
- Inputs and controls show a visible keyboard focus outline. Status and error messages use live-region roles where appropriate. Dialogs use native `<dialog>` elements for room confirmations and phone drawers.
- Supported animation is suppressed when `prefers-reduced-motion: reduce` is active. The shared 3D frame stops its animation tick under reduced motion but still renders the scene.
- Theme, sound and fullscreen controls are available on relevant pages. Sound is an opt-in toggle; procedural sound playback is subject to browser audio activation rules. Fullscreen is requested only after a user action and may be unavailable or refused by the browser.

The CSS sets a 320px minimum page width and responsive layout breakpoints. Controls and type scale with the viewport; responsive CSS is not proof of readability from a real TV or of assistive-technology conformance.

## Shared room model

A room has a host/shared board and individual phone or laptop controllers. Host identity is not tied to a device type: phones, tablets, laptops and TVs can host. A separate `/display` view can connect as a spectator to show the public board; it does not receive player hands or actions. A host can also choose Host & Play and bind a player seat to the host browser. See the [architecture](ARCHITECTURE.md) for the platform boundary and open physical-device checks.

Player colors and avatars identify a seat throughout the lobby, controllers, shared views and results. The avatar picker uses 49 flat tintable SVG avatars; a separate color choice changes the tint. Color is not the only identifier for a card, action or status: games use text, symbols or shapes where needed.

The home game shelf and host picker are driven by the game registry. They show category and availability filters, player range and listed duration. Only playable entries can be selected. A playable card provides a Rules action; Coming Soon cards are informational and disabled. Rules and settings are game-specific; there is no universal timer, Kids mode or scoring scale. See [the catalogue](GAME_DESIGNS.md) and the category guides for exact game behavior.

## `/` — Home

The home page is the public launcher. Its header contains the YayPlay brand, Games and How it works anchors, Hall of Fame, fullscreen and theme controls. The main hero pairs the “Your crew. Your game night.” heading and short platform explanation with a decorative game-night image. Three equal-priority links lead to **Show dashboard** (`/display`), **Host a game** (`/host`) and **Join a game** (`/join`). The hero also states the free-to-play, ready-game, player-range and no-account facts.

Below it are the game shelf, Quick Game Finder, three-step “How it works” section, trust cards, closing host/join actions and footer links. The shelf opens with playable games; users can toggle category and availability filters, and the screen announces how many entries are shown. Hosts see the full picker in the room lobby, where a playable entry can be selected and rules opened.

## `/host` — Host and room

### Before a room

The host setup page explains that a room can be hosted from a phone, tablet, laptop or TV. Creating a room may require the configured human check. If a saved host room is found, the page offers Resume match or End room. The host may choose Host only or Host & Play; Host & Play collects the host player's name, color and avatar for a private player seat.

### Lobby

The room lobby uses two responsive panels. One shows the six-character room code, QR invite, connection status, copy-link action, player/watch lists and room standings. The other shows the selected game, its own lobby settings, the game picker, Hall of Fame publication choice and Start state. Start stays disabled until a playable title, room connection and that game's minimum connected-player count are satisfied. Player roster controls can manage seats, waiting requests, room lock and removal. End room is separate from Start and asks for confirmation.

The room code and QR remain available during play. The host page warns that the host browser owns the live game and should remain open. Room recovery and error states are shown inline instead of silently presenting a running match.

### Live match

The host's shared board renders public game state. yUno uses its tabletop scene and host display; other playable titles use their game-specific generic host views. The active view may show a turn strip, round/timer, player status, scores and game board. A failed yUno 3D scene shows public text state and an option to return to the lobby; a generic game-view failure shows a notice and return control. These are not universal equivalent 2D game boards.

For team games, the host page replaces the Hall of Fame publish checkbox with a note that team games are not shown there.

The host can end the room through a separate confirmed action. On a host-player seat, private controls can be shown inline or opened in the same browser's `/host/play/:code` controller tab. The separate controller is linked to the host session with a secret URL-fragment key and a `BroadcastChannel`; the public host view does not reveal its private hand.

## `/display` — Separate public screen

Before connection, the display screen asks for the six-character room code and the configured human check. It also offers QR pairing: the display shows a temporary pairing QR/code for the host to approve from `/host`. After connecting, the page shows connection, stale-board and room-ended states; a disconnect action; a join QR; and the current public board. It never presents player hands or gameplay controls. Fullscreen, sound and theme controls are available. Disconnecting the display does not end the room.

## `/join` and `/join/:code` — Join and play

### Join form and lobby

`/join/:code` pre-fills the room code. A visitor can enter or scan a code, provide a display name, choose a player color and avatar, and join as a player or spectator. The form preserves entered values on recoverable errors. Guest name, color and avatar can be remembered locally and forgotten. A spectator sees public state only and can request or withdraw a player seat when supported by the room.

### Player controller

The controller header has sound and theme controls. Players see their identity, room/connection status, the shared game-specific phone view and any action error or retry state. In yUno this is the private [CardHandPad](GAME_DESIGNS_CARD.md#phone-cardhandpad); other playable games use their own phone view. The active game is not forced into a universal card layout.

The **Key** drawer holds the private seat recovery key. The **Menu** drawer provides room status, standings, seat request, appearance changes, optional profile link, sync and leave actions as available. The appearance drawer updates a joined player's color and avatar. Leaving is a player action; ending the room is not available from the player controller.

## `/leaderboard` — Hall of Fame

The page loads published, opted-in results. When data is ready it shows published-game count, ranked players, wins and a standings list with aliases, avatar/color and game IDs. Empty and unavailable states explain that there are no visible saved results or that results could not be loaded; they link to hosting, optional profile and home. It does not display guest-only matches, hands or room codes. Standings are derived from eligible published results, not invented sample scores.

## `/profile` — Optional profile and history

Guest play does not require an account. The signed-out page offers Google or email-code sign-in only after the user confirms the displayed 18+ or verifiable parental-consent statement. The signed-in view lets the player save an alias, avatar and color, opt in to future Hall of Fame wins, review personal match history (team games show "Team won" or "Team lost"), remove an individual history item, sign out, or withdraw consent and delete profile data. Errors and notices are shown in the page. Account details are explicitly kept off shared TV boards.

## `/privacy`, `/terms` and unavailable routes

`/privacy` and `/terms` render their corresponding legal pages. Unknown paths show a not-found page with a return-home link. All pages use the shared theme and typography.

## Current verification limits

Responsive CSS and local automated checks do not establish real-device acceptance. TV viewing-distance legibility, assistive-technology walkthroughs, physical device compatibility, and the relevant beta live-profile flows remain separate release checks; see [testing and deployment](TESTING_AND_DEPLOYMENT.md) and the [implementation plan](IMPLEMENTATION_PLAN.md). The UI documents the current implementation and does not mark these checks complete.
