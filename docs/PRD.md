# YayPlay product requirements

## What YayPlay is

YayPlay is a free-tier hobby party-game web app for people playing together in a room. A supported phone, tablet, laptop or TV can host. A second phone is not required because `/host` can keep host-only authority or include the host as a player. Players join through a room code or QR link. Spectators can watch public state. A laptop or TV can show `/display` as a shared TV screen, while phones use private controls.

YayPlay remains guest-first. Permanent accounts are optional. The app is for informal house groups and remote friends, not sale or formal competition. Internet access is required. Do not promise fixed latency or offline/LAN-only play.

Technical ownership and trust boundaries are in [ARCHITECTURE.md](ARCHITECTURE.md). Room authorization and data rules are in [REALTIME_AND_DB.md](REALTIME_AND_DB.md). Canonical catalogue and detailed game rules are in [GAME_DESIGNS.md](GAME_DESIGNS.md).

## Who uses it

- **Host:** Creates and closes the room, starts and ends games, manages lobby selection and publication, and acts as the authoritative game engine.
- **Player:** Joins a seat, sees a private hand or game-specific controller, sends actions and follows turn and result state.
- **Spectator:** Watches public lobby and game state without a hand or gameplay controls.
- **Shared display:** `/display` shows public room and game state on a TV or laptop. It cannot take a seat or control the host.
- **Profile owner:** An optional signed-in person can link a room seat, keep personal match history and choose whether to publish eligible public results.

Device type does not define a role. A phone, laptop or TV may host or play when supported. No account is required for normal guest play.

## Core journeys

1. **Host a room.** Open `/host`, choose **Just run the game** or **Run it and play**, and create a room. The lobby shows a six-character code and QR. The host selects a game from the catalogue and starts only when that game's minimum player count is met.
2. **Join a room.** Scan `/join/<CODE>` or enter the code on `/join`. Choose a 1-24-character name, avatar color and one of 49 supported avatar icons, then choose to play or just watch. The code is not itself admission.
3. **Play a game.** The host publishes public state and sends only authorized private state to each player. Players send actions. The host validates membership, turn, card ownership and game rules. Invalid actions return a rejection and fresh state, not a false success.
4. **Reconnect.** Anonymous sign-ins and saved seats stay on the device, with separate host, player and display sign-ins. Reopening the matching room link automatically returns the player; `/join` and home offer **Back to room** and **Not you?**. The latter starts a new sign-in without removing the old seat. Closing and reopening `/host` offers **Go back to room** or **End it and start a new one**; a refresh still restores automatically. One active tab per role prevents duplicate hosts and shared-seat controllers, with **Use this tab instead** to switch. After 24 hours without use, leave/end, removal or room closure, the relevant device details are forgotten. Blocked storage falls back to tab storage, then memory; those browsers may lose recovery when closed. In the gated full return build, a different phone chooses **I was already playing**, picks an away player's name and asks the host for approval. Names alone never give access. Approval retains cards, scores and linked profile, and the old phone sees **Your place moved to another phone** instead of joining twice. **Join as someone new** starts a fresh sign-in. Requests expire after three minutes without freeing a seat. The host answers on the host page or private player tab; TV boards never show requests. `VITE_CODELESS_RETURN_ENABLED` defaults off until the database and physical-device release gates are met; legacy recovery remains unchanged while off. A dropped player keeps their seat until they leave or the host removes them. A disconnected game player keeps the seat and hand while the game continues. A game waiting on them moves on after 60 seconds, or at once if the host presses **Skip**. Phones, the host page and shared displays reconnect by themselves. The room stays open for 24 hours after the host was last seen.
5. **Return to the lobby.** The host may end a game or complete a match. Ending early returns to the lobby without a winner. Only players who chose to leave lose their seat. A player who is away when a game starts sits it out and is seated again for the next one.
6. **Link a profile.** On an active room, a signed-in profile can request a short-lived, single-use link to the calling seat. Linking is forward-only. It does not move the seat, transfer host authority or retroactively publish a match.
7. **View history and rankings.** `/profile` shows private history. `/leaderboard` shows only eligible public rows and tied ranks. Opting out removes already published public rows.

## Catalogue and game rules

The code catalogue is the source of truth. It currently contains 26 playable games:

- Board: Battleships 2-6, Dots and Boxes 2-4, Four in a Row 2, Ludo Blitz 2-4, Noughts and Crosses 2, Snakes and Ladders 2-6.
- Card: Bluff / Cheat 2-8, Make 21 2-6, Snap! 2-8, Sneak Peek 2-8, yUno 2-10.
- Creative: Doodle Dash 3-8, Shape & Guess 3-8.
- Party: Bomb Defuse 2-8, Bomb Pass 2-8, Bumper Blobs 2-8, Colour Clash 2-8, Fib Finder 2-8, Hot Potato Meteor 2-8, Mini-Golf Showdown 2-8, Pass the Poison 2-8, Quiz Show 2-8, Simon Says 2-8.
- Puzzle: Memory Match 1-6.
- Word: Category Crunch 2-8, Word Rush 2-8.

It contains no Coming Soon games at present. If one is added, its card must not imply playable logic or screens.

Round counts, timers and presets come from the game registry. Each game gets a rules modal. The host must see only settings that the chosen game supports.

## Platform requirements

### Home and navigation

- The home page introduces the platform rather than one game and links to the catalogue, how-to content and Hall of Fame.
- Routes must use safe browser titles without room codes, recovery secrets or participant data.
- The catalogue supports category and availability filters.
- Appearance follows the device until the player chooses Light or Dark. The explicit choice stays in that browser and does not change identity or authorization.
- Full-screen browser mode is optional and initiated by the user.

### Rooms and lobby

- Generate room codes with `crypto.getRandomValues` using `ABCDEFGHJKMNPQRSTUVWXYZ23456789` and reserve them atomically. Retry a code collision up to ten times.
- Trimming and validation remain mandatory: names are 1-24 characters and avatars, room codes and roles must be valid.
- Duplicate names are allowed and must be visually distinguished.
- Admit up to ten players and 20 spectators, including queued players.
- A player request made during a game or in a full lobby waits as a spectator. Spectators may request or withdraw a next-game seat.
- Preserve connected players first, then promote earliest connected requests. A disconnected requester keeps their queue position. Only watchers and displays that have been away for 30 minutes are cleared.
- Lobby-only Copy invite link and private place-code copy must report success and failure separately and provide a usable manual fallback.
- Closing a room requires an accessible confirmation.
- End room and other destructive controls must be clearly marked.
- Only the host can start or end a game.

### Devices and displays

- A shared TV screen is optional and must not be required for play.
- A running game must fit one screen without scrolling on TVs from 960×540 and phones from 360×640, in 3D and 2D.
- Every 3D board must have a 2D version that shows the same game.
- `/display` is read-only and receives public state only. It cannot receive private hands or player controls.
- `/host` combines host authority and any host player's private controller. Player controls must remain separate from the shared screen.
- Reverse-QR display pairing is a live product direction, but physical-device verification remains open.

### Privacy and profiles

- A browser's Supabase anon key is public configuration. It is not an authorization secret or service-role key.
- Never put private hands, secrets, tokens, recovery credentials or join information in public state, URLs, logs or analytics.
- Names and incoming messages are untrusted and must be rendered and validated safely.
- Profiles are separate from anonymous room membership. A profile does not become a seat or transfer host authority.
- A signed-in profile links to a seat with a single-use token valid five minutes. Linking applies only forward in time.
- When a match settles, personal history is saved for linked, non-disqualified seats. History errors warn without blocking settlement.
- Hall of Fame publication requires host publication, player Hall of Fame opt-in, at least two players and no walkover. Solo and draw matches may be in personal history without a winner.
- Guests never create public Hall of Fame rows.
- Team games save "team won" or "team lost" to personal history and never appear on the Hall of Fame.
- Opting out removes already published public rows. Profile erasure is serialized against settlement and removes personal and public profile data.
- Sign-out unlinks all room seats and must fail visibly rather than claim success if unlinking fails.
- Publish a clear privacy notice and deletion behavior. India DPDP notice content, including English/Hindi views and 18+ consent/erasure, must stay accurate and reviewed.

### Safety, reliability and costs

- Tolerate variable latency and dropped connections without claiming measured uptime or delivery guarantees.
- Show pending, rejected and reconnect states. Refresh from authoritative snapshots instead of assuming message order.
- Responsive touch layouts must work on phones, tablets, laptops and TVs. Do not rely on color alone.
- Keep an accessible 16:9 shared display layout with safe margins and clear turn, connection and result text.
- Use only free services or no-charge tiers. Never enable paid plans or automatic upgrades.
- A provider limit or service failure must show a useful error and must not trigger paid overages.
- After a refresh, return the host to the same room and restore the match only from a real saved copy. Never fabricate a game after the host page is lost.
- No game may wait forever for a disconnected player.

## Result and history behavior

At settlement, the database records personal history for eligible linked seats. It does not block room settlement if history recording fails. The host browser decides match winners and placements, because no independent anti-cheat service exists against a dishonest host.

Publication is controlled by the match publish flag and the player's opt-in. It is off by default at room/match data level. The host checkbox is a client choice and must be checked by the host at the start of the match. Hall of Fame reads the latest 100 public rows and groups display by alias, color and avatar.

## Current status

- Beta 7ccb106 is deployed and includes the 20 playable and 6 Coming Soon registry entries, profile/history UI and review fixes.
- v1-v15 are applied to the disposable testdb.
- Sneak Peek, Bomb Defuse, Mini-Golf Showdown, Bumper Blobs, Doodle Dash and Shape & Guess (the 21st to 26th playable games) are built locally; they are not on beta and their v16 to v21 migrations are not applied.
- Away-player skips, resume for every game, manual Battleships placement and checked words for the two word games are built locally and not yet on beta.
- The family-night UI/UX fixes, 24-hour room retention (v22) and return without a code (v23, switched off by default) are built locally and not yet on beta.
- Latest local results are in the [verification record](TESTING_AND_DEPLOYMENT.md#verification-record).
- v14 SQL passed 32 temporary local PostgreSQL checks. Saved history has not yet been tried on hosted testdb.

## Open items

- A match resumes only on the same host device and browser; the host cannot move to another device.
- The word lists are not complete, so the host decides unlisted answers.
- Simon Says sends the sequence during playback; browser-dev-tools users can still record it then.
- Live multi-device UAT for newer games, live profile OAuth/OTP smoke tests, real-device acceptance, Grievance Officer email, and main/live promotion remain open.
- Any new project, such as live, needs the migrations before the matching client. Matches settled in the deployment gap can lack history.