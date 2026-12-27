# Yayplay product requirements

**Status:** This file and the linked app-owned architecture, design and game
documents are the product source of truth. The shared P02-P08 platform is
implemented locally. The v2/v3 migrations are applied to the approved
disposable test database, while frontend deployment, hosted authorization and
physical-device behavior remain unverified. P01A Yuno rules and recovery are
implemented locally and await that beta deployment and hosted verification. See
[IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for phase boundaries and
verification.

## Approved shared-platform baseline

- The home page introduces the device-independent host/player experience and
  links to the game shelf, How to play, and the Hall of Fame.
- Closed beta website access requires a shared beta password before the app
  loads. This is a test-site boundary, not production authentication and not
  a replacement for Supabase authorization.
- **Implemented locally:** the [arcade launcher](UI_UX_DESIGN.md#proposed-arcade-launcher)
  introduces the platform rather than one game. It offers **Show dashboard**
  (`/display`), **Host a game** (`/host`) and **Join a game** (`/join`) in
  that order, with the dashboard focused on an ordinary initial home load.
  It preserves hash navigation and existing focus. Browser full screen is
  optional and user-initiated.
  The local `/display` build connects as a restricted read-only room member;
  hosted authorization and physical-TV verification remain open.
- The catalogue and rules for all reference and original planned games are
  documented in
  [GAME_DESIGNS.md](GAME_DESIGNS.md). The playable card game is **Yuno**;
  the future colour-word reaction game is a separate entry named **Colour Clash**.
- Only Yuno is playable. The 25 future games are labelled
  Coming Soon and do not have implemented game logic or screens.
- The host, join, player and spectator flows use the revised
  room, identity, QR, CAPTCHA and private Realtime behavior. The host currently
  can choose Host only or Host & Play before room creation.
- `/leaderboard` is a visual placeholder only until a separately reviewed
  persistence phase. It must not show invented results.

## Vision and audience

YayPlay is a web-based multiplayer party platform. A host can use a supported
phone, tablet, laptop or TV. A TV or laptop may show the shared public
dashboard; it is optional, not a required host device. Players and spectators
can join from supported browsers. The host is intended to be able to take a
player seat on the same device. The local host page has integrated private
controls and a host-bound seat path; the supporting v2 migration is not
applied. A dedicated read-only shared-display role is implemented locally and
awaits server and device verification. It is for
house-party groups on Wi-Fi or mobile data and friends joining remotely. It is
the owner's hobby project and is not being built for sale. Internet access is
required. Today there is no user-facing account. Guest play must remain
available without signing in when optional profiles arrive.

### Planned platform outcomes

See the [implementation sequence and estimates](IMPLEMENTATION_PLAN.md#platform-work-and-estimates).
The plan excludes implementing the 15 additional games.

- **Implemented locally:** Yuno uses the agreed 108-card UNO-based rules and an in-app
  how-to guide, as described in the
  [current local guide](GAME_DESIGNS_CARD.md#yuno-how-to-play). Challenge
  reveals are private to the eligible challenger. Add a private seat-recovery
  code for a lost player session. The reviewed v3 migration is applied to the
  disposable test database; hosted authorization and a real-device flow remain
  unverified.
- **Implemented locally:** filter games by category on both home and host screens. Only hosts select
  playable games. Show only settings supported by the chosen title. Yuno
  keeps its existing turn timer, not rounds or kids mode.
- **Implemented locally:** a guest may reuse a browser-local nickname and avatar color or clear them.
  These preferences never restore a seat. Guests, including a playing host,
  compete on the room leaderboard across rematches until closure or expiry.
- Optional permanent profiles use Google or an emailed code. A guest may link
  during a match without changing seats, at the podium or later in that open
  room. Save the current match on completion and offer private import of
  earlier own results. Keep only one's own private history until deleted.
  No claims after closure, no retroactive publication or ranked wins.
- The host may enable publication at creation (off by default). Before
  admission, explain that linked players' match names and results may stay
  public indefinitely with deletion by the app owner only. No player checkbox
  for match publication. Guests never appear on public pages. Preserve true
  placements and omit guest-only games, even if publishing was enabled.
- Separately, profiles opt into overall and per-game rankings by most wins
  in published games. Equal totals share rank. Deleting a private result
  removes its ranked win; opting out clears totals permanently. Neither
  removes a public match entry. Kids mode does not change publication.
- Only the original host session may resume a saved match before room expiry.
  Restore timers from the last saved state on explicit Resume. This is not
  host transfer or recovery by signing into a profile on another device.

### Device and role requirements

- Device type does not determine role: a device may host, participate, spectate
  or show common room/game information.
- A host must be able to host from the same device they use as a player; a
  second phone is not required. A player's private controls must remain separate
  from the common dashboard.
- A TV or laptop may be used as a central shared display, but the room must
  still work when no separate display is available.
- The local `/host` route combines host authority and the shared screen, while
  Host & Play reveals a separate private controller only after explicit action.
  `/display` uses a distinct display-only topic. The supporting v2 migration
  and physical-device checks remain required before calling either verified.

## Journeys

1. **Host on any supported device:** Open `/host`, choose Host only or Host &
   Play, create a room, show its code
   and QR, wait in the lobby, select Yuno and start with 2-10
   seated players. A TV or laptop may show the shared dashboard. A playing
   host counts as one player and uses private local controls.
2. **Join from another device:** Scan the QR or open `/join` and
   scan it in the app or enter the code. Choose a name, avatar color and player
   or spectator role. Wait in the lobby, then use the card-hand controller or
   watch the public game state.
3. **Auto-reconnect:** A phone with its anonymous session intact reconnects to
   the same seat and receives fresh state and its own hand. If its per-tab
   session is lost, it cannot recover that seat in v1. A temporary host
   connection loss can recover while its page and in-memory state remain alive
   and the room lease has not expired.
4. **Remote spectator:** Join as a spectator from a supported browser and see
   the public lobby and game state without a hand or gameplay controls. A
   remote spectator does not receive the host's rendered Three.js video or
   audio.

## v1 functional requirements

- Generate an active six-character room code using `crypto.getRandomValues`
  and `ABCDEFGHJKMNPQRSTUVWXYZ23456789`; display `XXXXXX`. The QR points
  to the app origin's `/join/<CODE>`. Uppercase input and strip invalid
  characters; validate its final length and alphabet on the server.
- Offer an in-app QR scanner on the join form. Request camera access only
  after a tap, process frames on the device, and accept room links from the
  same app origin. Scanning fills the code without joining automatically.
  Keep manual entry available when the camera or scanning is unavailable.
- Reserve codes atomically; retry a collision with a fresh code up to ten
  times, then show an error. Anyone with the code may request admission. A
  trimmed 1-24-character name is mandatory for each player and spectator;
  duplicate names are allowed and visually distinguished.
- Allow up to ten players and 20 spectators, including queued players. Player
  requests wait as spectators when a game is underway or all seats are full.
  Spectators may request or withdraw a next-game seat. Preserve connected
  players first, then promote the earliest connected requests. A disconnected
  requester retains their queue position for the 60-second grace period.
- Hold a disconnected lobby player or spectator place for 60 seconds. A player
  retains their seat and hand during the current game; release disconnected
  game-player seats when returning to the lobby.
- Show players, connection status, game selection and start eligibility. Only
  the host starts or ends a game; ending early returns to the lobby without a
  winner. The host can close the room and create a new code. There is no kick
  or ban feature.
- Yuno: colored number and action cards, Skip, Reverse, Draw Two,
  Wild and Wild Draw Four; call last card or take a penalty; display a winner
  podium. The canonical rules are in
  [GAME_DESIGNS_CARD.md](GAME_DESIGNS_CARD.md#yuno).
- List **Yuno** as playable and the 25 upcoming games as disabled Coming Soon
  cards. This includes the 15 reference games—Quiz Show, Four in a Row,
  Word Rush, Memory Match, Doodle Dash, Colour Clash, Simon Says,
  Category Crunch, Fib Finder, Dots and Boxes, Noughts and Crosses,
  Snakes and Ladders, Snap!, Make 21 and Battleships—and the 10 original
  app-design entries: Bluff / Cheat, Cabo, Bumper Blobs, Hot Potato Meteor,
  Bomb Pass, Bomb Defuse, Pass the Poison, Mini-Golf Showdown, 3D Pictionary
  and Ludo Blitz. Group them by their respective categories. Their player
  ranges, scoring and target rules are in
  [GAME_DESIGNS.md](GAME_DESIGNS.md).
- Keep each player's hand private from other ordinary players using anonymous
  identities and server-enforced private channels. The host sees all hands in
  its browser state and is trusted; see [ARCHITECTURE.md](ARCHITECTURE.md).
- Show useful join, connection, timeout, invalid-action and recovery errors;
  never pretend an unconfirmed action succeeded.

## Non-functional requirements

- Tolerate variable 4G/5G latency and dropped connections: no fixed latency
  promise until measured. Show pending state and recover from authoritative
  snapshots rather than assuming delivery or message order.
- Use responsive, touch-friendly layouts across phones, tablets, laptops and
  TVs. Keep a readable 16:9 shared display with safe margins when one is used;
  do not rely on color alone.
- Require no login. Anonymous Supabase identity is created in the background;
  its session is stored per tab for reconnect. Free Cloudflare Turnstile may
  occasionally show a human-verification challenge.
- Use only free services or no-charge free tiers for development, testing,
  hosting and integrations. Check current usage terms, quotas and overage
  billing before using a service; a free allowance alone does not guarantee
  that an account cannot be charged.
- Do not enable paid plans, add-ons, billable overages or automatic upgrades.
  If a service cannot remain free, stop and ask; show a useful error when a
  provider limit prevents play.
- Reconnect gracefully when possible, and explain unrecoverable host refresh or
  lost phone session. Do not silently restore or fabricate a game.
- Never put private hands or secrets in public state, logs, URLs or analytics.

## Out of scope and roadmap

**Phase 1 exclusions:** user-facing accounts, matchmaking, native apps,
offline/LAN-only play, voice/video streaming, persistent live games, custom
decks, host migration, kick/ban, anti-cheat against the host, and playable
games beyond Yuno. Host-as-player, display-only shared screens and temporary
room results are implemented locally. Their v2 migration is applied to the
disposable test database, but the current frontend is not deployed with it and
hosted verification remains open. Same-host recovery, profiles, history and
publication remain unimplemented.

- **Phase 1:** Rebuild the shared screens and catalogue using the approved
  Arcade at Night visual direction while preserving current room behavior.
- **Later targets:** Add same-host recovery, optional profiles,
  private history and host-opt-in public results with separate lifetime ranking
  consent after authorization, privacy, retention, concurrency and cost review.
- **Future:** Implement the 15 games specified in
  [GAME_DESIGNS.md](GAME_DESIGNS.md) only after their scope and timing are
  approved.
