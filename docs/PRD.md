# Yayplay product requirements

**Status:** Agreed v1 target; the build is in progress and remains incomplete.
See [implementation_plan.md](implementation_plan.md)
for current decisions and prerequisites.

## Vision and audience

Yayplay is a web-based multiplayer party platform. A TV or laptop shows a shared
Three.js dashboard; phones are lightweight controllers. It is for house-party
groups sharing Wi-Fi or mobile data and friends joining from other cities.
It is the owner's hobby project and is not being built for sale. Internet
access is required. Players do not create an account or log in.

## Journeys

1. **Host on TV:** Open `/host`, create a room, show its code and QR, wait in
   the lobby, select Color Clash and start with 2-10 players. The host browser
   runs the game and shows the winner and remaining players' card counts.
2. **Join on phone:** Scan the QR using the phone camera, or open `/join` and
   scan it in the app or enter the code. Choose a name, avatar color and player
   or spectator role. Wait in the lobby, then use the card-hand controller or
   watch the public game state.
3. **Auto-reconnect:** A phone with its anonymous session intact reconnects to
   the same seat and receives fresh state and its own hand. If its per-tab
   session is lost, it cannot recover that seat in v1. A temporary host
   connection loss can recover while its page and in-memory state remain alive
   and the room lease has not expired.
4. **Remote spectator:** Join as a spectator from a phone or laptop and see the
   public lobby and game state without a hand or gameplay controls. A remote
   spectator does not receive the host's rendered Three.js video or audio.

## v1 functional requirements

- Generate an active six-character room code using `crypto.getRandomValues`
  and `ABCDEFGHJKMNPQRSTUVWXYZ23456789`; display `XXX - XXX`. The QR points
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
- Color Clash: colored number and action cards, Skip, Reverse, Draw Two, Wild
  and Wild Draw Four; call last card or take a penalty; display a winner
  podium. The authoritative rulebook is [GAME_DESIGN_COLOR_CLASH.md](GAME_DESIGN_COLOR_CLASH.md).
- List Color Clash as playable and the following named games as disabled
  Coming Soon cards: Bluff / Cheat, Bomb Defuse, Pass the Poison, Cabo, Bumper
  Blobs, Hot Potato Meteor, Bomb Pass, Mini-Golf Showdown, 3D Pictionary and
  Ludo Blitz. The registry groups them into Cards, Action & Physics, Bluffing,
  Precision, Creative & Trivia, and Board & Dice.
- Keep each player's hand private from other ordinary players using anonymous
  identities and server-enforced private channels. The host sees all hands in
  its browser state and is trusted; see [ARCHITECTURE.md](ARCHITECTURE.md).
- Show useful join, connection, timeout, invalid-action and recovery errors;
  never pretend an unconfirmed action succeeded.

## Non-functional requirements

- Tolerate variable 4G/5G latency and dropped connections: no fixed latency
  promise until measured. Show pending state and recover from authoritative
  snapshots rather than assuming delivery or message order.
- Use a mobile-first, touch-friendly portrait controller and a readable 16:9
  TV layout with safe margins. Do not rely on color alone.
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

**v1 exclusions:** user-facing accounts, matchmaking, native apps, offline/LAN-only play,
voice/video streaming, persistent games or leaderboards, custom decks, host
migration, kick/ban, anti-cheat against the host, and playable games beyond Color Clash.
Host refresh ends the in-memory game.

- **Wave 1:** Shared lobby and Color Clash, as specified here.
- **Wave 2:** Explore additional games and controllers after v1; selection and
  timing are not approved.
- **Wave 3:** Explore broader categories and optional persistence after Wave 2;
  selection and timing are not approved.
