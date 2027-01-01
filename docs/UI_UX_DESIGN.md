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

A room has a host/shared board and individual phone or laptop controllers. Host identity is not tied to a device type: phones, tablets, laptops and TVs can host. A separate `/display` view can connect to show the public board; it does not receive player hands or actions. A host can also choose **Run it and play** and bind a player seat to the host browser. See the [architecture](ARCHITECTURE.md) for the platform boundary and open physical-device checks.

Player colors and avatars identify a seat throughout the lobby, controllers, shared views and results. The avatar picker uses 49 flat tintable SVG avatars; a separate color choice changes the tint. Color is not the only identifier for a card, action or status: games use text, symbols or shapes where needed.

The home game shelf and host picker are driven by the game registry. They show category and availability filters, player range and listed duration. Only playable entries can be selected. A playable card provides a Rules action; Coming Soon cards are informational and disabled. Rules and settings are game-specific; there is no universal timer, Kids mode or scoring scale. See [the catalogue](GAME_DESIGNS.md) and the category guides for exact game behavior.

## `/` — Home

The home page is the public launcher. Its header contains the YayPlay brand, Games and How it works anchors, Hall of Fame, fullscreen and theme controls. The main hero pairs the “Your crew. Your game night.” heading and short platform explanation with a decorative game-night image. Three links lead to **Use this as the TV screen** (`/display`), **Start a game night** (`/host`) and **Join a game** (`/join`). On a phone **Join a game** comes first and stands out; on larger screens the TV choice does. The hero also states the free-to-play, ready-game, player-range and no-account facts.

Below it are the game shelf, Quick Game Finder, three-step “How it works” section, trust cards, closing host/join actions and footer links. The shelf opens with playable games; users can toggle category and availability filters, and the screen announces how many entries are shown. Hosts see the full picker in the room lobby, where a playable entry can be selected and rules opened.

## `/host` — Host and room

### Before a room

The host setup page explains that a room can be hosted from a phone, tablet, laptop or TV. Creating a room may require the configured human check. If this tab was hosting a room, the page returns to it by itself and shows Returning to room… with an End this room instead action until it succeeds. The host may choose **Just run the game** or **Run it and play**; the second collects the host player's name, color and avatar for a private player seat.

### Lobby

The room lobby uses two responsive panels. One shows the six-character room code, QR invite, connection status, copy-link action, player/watch lists and room standings. Names show in full, with a green dot while connected and the word **Away** when not. The other shows the selected game, its own lobby settings, the game picker, Hall of Fame publication choice and Start state. Start stays disabled until a playable title, room connection and that game's minimum connected-player count are satisfied. Player roster controls can manage seats, waiting requests, room lock and removal. End room is separate from Start and asks for confirmation.

**How to play** is always shown beside the game list, without opening anything. It follows the game under the remote's focus or the mouse, and otherwise shows the chosen game. The chosen game's settings sit below it, and its name and Start stay at the top while the list scrolls. On a phone, choosing a game brings Start and its rules into view. The rules fit a 960×540 TV in full, because a remote cannot scroll them.

The game picker uses small one-press tiles. Arrow keys on a TV remote move between them, and choosing a game moves to Start, so any game starts within 15 presses after choosing its kind. Before play the host page warns that the host browser owns the live game and should remain open. Room recovery and error states are shown inline instead of silently presenting a running match.

A host reopening `/host` sees **Room ABC234 is saved**, with **Go back to room** and **End it and start a new one**. A refresh returns automatically. Closing the host tab pauses play, rather than deliberately ending the match; the warning tells the host to reopen it on the same device.

### Live match

A running game fills exactly one screen, with no scrolling in any game. One slim bar holds the room code, connection dot, **Next round now** (while results show), **Play again** (at the end), **Choose another game**, Rules, sound and End room. Below it:

- a heading with the game, round, what is happening and the countdown;
- the board, as large as the space allows, with a 3D/2D button on 3D boards;
- the players beside it, with scores, who is playing now, who is next and, at the end, their places;
- one line for the latest event.

Text scales with the screen: at least 14px at 960×540 and 28px at 1920×1080, apart from initials and suit marks printed on the pieces themselves. A margin of 2.5% is kept at each edge because some TVs crop the picture. If the view fails, a notice and a way back to the game list appear.

**3D or 2D.** A screen starts in 3D. It changes to 2D by itself when 3D is missing, is lost during a game, stays below 20 frames a second, or needs over 1.5 seconds for several pictures in a row. The button's choice is remembered on that device for every game, and a person who picks 3D is not overruled. Games that never needed 3D no longer load it.

**Sound.** Turns, moves, right and wrong results and wins have short sounds on every game. Phones that allow it also vibrate. The sound button stops all of it.

For team games, the host page replaces the Hall of Fame publish checkbox with a note that team games are not shown there.

The host can end the room through a separate confirmed action. On a host-player seat, **Show my controls** (or **Reveal hand** in yUno) puts the private controls beside the board, or in place of it on a phone. They can also be opened in the same browser's `/host/play/:code` controller tab. The separate controller is linked to the host session with a secret URL-fragment key and a `BroadcastChannel`; the public host view does not reveal its private hand.

## `/display` — Separate public screen

Before connection, the screen shows a pairing QR and code by itself for the host to approve from `/host` under **Connect a TV**. It renews when it runs out, for about half an hour. Typing the six-character room code is the second choice beside it. A configured human check must be completed first. A refresh returns to the same room. After connecting, the page shows connection, stale-board and room-ended states; a disconnect action; a join QR; and the current public board. A running game uses the same one-screen layout as the host, with Refresh and Disconnect in the bar. It never presents player hands or gameplay controls. Fullscreen, sound and theme controls are available. Disconnecting the display does not end the room.

## `/join` and `/join/:code` — Join and play

### Join form and lobby

`/join/:code` pre-fills the room code. A visitor can enter or scan a code, provide a display name, choose a player color and avatar, and join as a player or **Just watch**. The form preserves entered values on recoverable errors. Guest name, color and avatar can be remembered locally and forgotten. A spectator sees public state only and can request or withdraw a player seat when supported by the room.

The device remembers a joined seat. Reopening its room link returns automatically. Home and `/join` instead offer **Back to room ABC234 as Mia**, with **Not you?** beside it. **Not you?** forgets the local player sign-in and name without freeing the old room seat. Leave frees the seat and forgets the sign-in. Details expire after 24 hours without use; blocked storage may remember only the current tab. A second tab of the same role shows **Already open in another tab** and **Use this tab instead**; takeover stops the old page first. Host, player and TV roles can each have a tab.

The return UI is on by default; building with `VITE_CODELESS_RETURN_ENABLED=false` restores the place-code screens. **I was already playing** opens a paged list of away saved players, four per page, with names and avatars. Waiting players remain eligible; voluntary watchers are not listed. Pick a name, confirm it and ask the host. Empty, loading, connection-error, waiting, refusal, cancellation, expiry and approved states explain the next action. No saved players says **Everyone is still connected. Wait a minute and try again.** Requests last three minutes; this does not remove a player or close a room. The screens fit 360x640 with at least 44-pixel buttons.

The host sees one compact request at a time, with the number waiting, **Let them back in** and **No**. It makes the existing turn-notification sound unless muted and supports remote arrow/Enter controls. The host's private player tab can answer too; the game carries on and the TV page never shows this prompt. If the old phone wakes, it sees **Your place moved to another phone**, with **I was already playing** or **Join as someone new**. The latter forgets the old identity first, rather than quietly creating a duplicate player.

### Player controller

A running game fills exactly the phone's screen, upright or on its side, with no scrolling. The top bar shows the player's name, a connection dot, **Rules** and **Menu**. The next line says **YOUR TURN!** or whose turn it is, with the countdown. The board and buttons take the rest; on its side, the board is on the left and the buttons on the right. Text boxes sit at the top so the keyboard does not cover them. In yUno this is the private [CardHandPad](GAME_DESIGNS_CARD.md#phone-cardhandpad); other playable games use their own phone view. After a round the phone shows that player's own result, and at the end **You won!** or their place.

When the phone loses its link it says **Connection lost. Reconnecting…** and takes the same seat again by itself. When only the host is quiet it says **Waiting for the host’s screen. Your place is saved.** When the room has closed it says so and offers **Join another room**.

The **Menu** is the same in every game. It holds Refresh, Leave room, sound, appearance, asking to play or watch, room standings and the optional profile link. The full return build shows no private recovery credential or copy button. Legacy recovery remains unchanged while its build switch is off, but no longer works with testdb; see the [rollout history and gates](IMPLEMENTATION_PLAN.md#step-c-remove-the-place-code). The appearance drawer updates a joined player's color and avatar. Leaving is a player action; ending the room is not available from the player controller.

## `/leaderboard` — Hall of Fame

The page loads published, opted-in results. When data is ready it shows published-game count, ranked players, wins and a standings list with aliases, avatar/color and game IDs. Empty and unavailable states explain that there are no visible saved results or that results could not be loaded; they link to hosting, optional profile and home. It does not display guest-only matches, hands or room codes. Standings are derived from eligible published results, not invented sample scores.

## `/profile` — Optional profile and history

Guest play does not require an account. The signed-out page offers Google or email-code sign-in only after the user confirms the displayed 18+ or verifiable parental-consent statement. The signed-in view lets the player save an alias, avatar and color, opt in to future Hall of Fame wins, review personal match history (team games show "Team won" or "Team lost"), remove an individual history item, sign out, or withdraw consent and delete profile data. Errors and notices are shown in the page. Account details are explicitly kept off shared TV boards.

## `/privacy`, `/terms` and unavailable routes

`/privacy` and `/terms` render their corresponding legal pages. Unknown paths show a not-found page with a return-home link. All pages use the shared theme and typography.

A browser too old to run the app (roughly before Chrome 111 or Safari 16.4) shows a plain message suggesting another device, with **Try anyway**, instead of a blank page.

## Current verification limits

Responsive CSS and local automated checks do not establish real-device acceptance. TV viewing-distance legibility, assistive-technology walkthroughs, physical device compatibility, and the relevant beta live-profile flows remain separate release checks; see [testing and deployment](TESTING_AND_DEPLOYMENT.md) and the [implementation plan](IMPLEMENTATION_PLAN.md). The UI documents the current implementation and does not mark these checks complete.
