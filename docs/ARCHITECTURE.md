# YayPlay architecture

## What it is

YayPlay is a Vite, React and TypeScript browser app. It renders shared and private game views with vanilla Three.js and CSS fallbacks. Supabase provides anonymous and profile authentication, Postgres functions/policies and private Realtime Broadcast. Vercel serves the static app and can gate the closed beta with server-only routing middleware.

Product behavior is in [PRD.md](PRD.md). Data and authorization rules are in [REALTIME_AND_DB.md](REALTIME_AND_DB.md). Game design is in [GAME_DESIGNS.md](GAME_DESIGNS.md). Verification and deployment are in [TESTING_AND_DEPLOYMENT.md](TESTING_AND_DEPLOYMENT.md).

## Who and what runs

- **Host browser:** Creates the room, runs authoritative game logic, owns the deck and state, validates actions and publishes public/private snapshots.
- **Player browser:** Joins a seat and sends player actions. It receives public state and only its own authorized private state.
- **Spectator browser:** Receives public state and may request public sync. It has no private hand or game action authority.
- **Display browser:** `/display` receives public state for a TV or laptop. It has no player or host controls.
- **Supabase Auth:** Supplies an anonymous identity per browser tab and a separate profile identity for optional permanent accounts.
- **Supabase Postgres:** Reserves room codes, manages memberships, leases and settlement/history functions, and enforces RLS.
- **Supabase Realtime:** Carries transient public and private Broadcast messages. It is not a durable game or history store.
- **Vercel:** Hosts the static app and closed-beta gate. It is not the game server.

## Route flow

| Route | Purpose | Current boundary |
| --- | --- | --- |
| `/` | Launcher, catalogue and how-to sections | Public platform entry. |
| `/host` | Create and run a room | Host authority and optional host player controller. |
| `/join` | Join, spectator and seat recovery flow | Manual code entry and camera QR scan. |
| `/join/:code` | Pre-fill the join flow | QR links fill the code but do not submit automatically. |
| `/host/play` or host play view | Host-private player controller | Shown only after explicit Host & Play action. |
| `/display` | Shared public dashboard | Display-only server membership and public state. |
| `/profile` | Optional account, linking and private history | Isolated profile auth session. |
| `/leaderboard` | Hall of Fame | Latest eligible public match rows. |
| `/privacy`, `/terms` | Legal and privacy information | English/Hindi privacy notice where applicable. |
| Unknown route | Not-found screen | Links back to `/`. |

Navigation is not membership. A route does not grant room or private-channel access. Supabase identity and server-managed room membership decide what a client can receive.

## Runtime flow

1. A browser creates or receives an anonymous Supabase identity and stores its session in browser session storage.
2. A host calls a database function to reserve a unique six-character code and room UUID.
3. A joining browser validates code and requested role, then a database function binds membership to `auth.uid()`.
4. The host subscribes to public and private topics. The database/RLS/Realtime policies authorize membership and direction.
5. The host holds the full game state and serializes actions. The host validates a version, action ID and game rule before changing state.
6. The host publishes public snapshots and matching private snapshots to each authorized player.
7. Animation and presentation never decide outcomes. A full snapshot or reconnect sync replaces stale presentation state.
8. At settlement, the database records room/match result rows and optional profile history. A host refresh removes the live in-memory game unless a future reviewed host-save is implemented.

## Trust boundaries

The browser host is trusted for gameplay and can modify its own client. Anonymous Auth prevents unrelated identities from receiving rooms, but it is not verified human identity and does not prevent a dishonest host, stolen device or collusion.

Keep these boundaries:

- The `VITE_SUPABASE_ANON_KEY` is public configuration. Never expose a Supabase service-role key to a browser.
- Private hands, recovery codes and profile tokens are never placed in public state, URLs or analytics.
- Room and game UUIDs isolate reused codes and later matches.
- A player's seat and private topic are server-bound to identity and membership, not a client-supplied name or player ID.
- Realtime caches authorization. Policy changes do not instantly disconnect an open socket. Hosts must stop publishing private hands to released members and replace the room for a visitor who must be excluded.
- Names and incoming messages are untrusted. Render text safely and reject unknown events and malformed fields.
- Public Realtime access stays disabled. Fail closed when setup or authorization fails.

## Device and role design

A TV or laptop can show `/display`, but play does not require a separate display. `/host` also owns the common screen and can include a host player. The host player seat is server-bound to the host identity only through reviewed room operations.

`/display` opens a display-only membership and may receive public presence and snapshot state. It cannot convert to a player, request a seat or publish gameplay actions. Reverse-QR pairing is a proposed/partly implemented UX direction and requires live authorization and physical-device verification before it is considered complete.

## Services

| Service | Purpose | Current status |
| --- | --- | --- |
| Supabase Auth | Anonymous room sessions and optional profile sign-in | Anonymous Auth is in use. Profile auth is implemented locally and needs live smoke testing. |
| Supabase Postgres | Room, membership, settlement, history and profile functions | v1-v15 applied to testdb. |
| Supabase Realtime Broadcast | Transient public and private live state | Private topics use RLS/private channel checks. Live authorization coverage remains open. |
| Cloudflare Turnstile | Limit automated account creation | Real Turnstile remains for main/live. Disposable beta testdb CAPTCHA is disabled behind the beta gate. |
| Vercel Middleware | Closed-beta website password gate | Server-only gate is used for beta. It does not protect direct Supabase API calls or replace RLS. |
| Static web hosting | Serve build output over HTTPS | Beta uses testdb. Main/live is separate and not deployed. |

Only free or no-charge tiers are allowed. Check current quotas and billing before use. Never enable paid plans or automatic upgrades.

## Database and Realtime boundaries

Postgres owns room reservations, membership, queue, room phase, leases, settlements and optional profile history. Realtime Broadcast owns transient live transport. It is not a replay log and cards/hands/game snapshots are not persisted in ordinary live actions.

Public topics carry lobby and public game state. Per-member ingress topics carry presence and player actions. Per-player outbound topics carry hands and player-specific results. Display topics carry only display presence. Spectators have public ingress but no private hand topic.

Full technical event shapes and SQL rules are owned by [REALTIME_AND_DB.md](REALTIME_AND_DB.md).

## Code layout

- `src/platform/` owns shared app shell, pages, lobby, room connection, identity and reusable components.
- `src/games/registry.ts` owns game catalogue metadata, player ranges and supported settings.
- `src/games/<game>/` owns a game's logic and host/phone presentation.
- `src/platform/components/three/` owns shared 3D presentation and private hand rendering as needed.
- `src/tests/` owns unit and mocked room tests.
- `tests/` owns integration and browser tests.
- `supabase/migrations/` owns immutable SQL migrations.

A game-specific implementation owns rules and state. Shared platform code owns room lifecycle, display, controllers and transport. Reuse existing patterns instead of copying controls or transport logic between games.

## Current implementation status

- 25 catalogue entries are marked playable and 1 is Coming Soon. Sneak Peek, Bomb Defuse, Mini-Golf Showdown, Bumper Blobs and Doodle Dash are built locally and not yet on beta.
- Host, join, spectators, display, host player, private hands and common Three.js presentation are implemented in local code.
- Profile, profile-to-seat linking and personal/public result UI are implemented locally.
- v14 and v15 have local SQL test evidence and are applied to testdb; saved history has not been tried there.
- Beta 7ccb106 is deployed to `beta-yayplay`; main/live is not.
- Live OAuth/OTP, real-device display, multi-device games and hosted authorization remain open.

## Open architecture work

- Apply migrations to any other project only with owner approval, before the matching client.
- Add or improve hosted authorization tests for private channels and stale subscriptions.
- Complete host-save/recovery only under a new reviewed migration. Rebuild deadlines from saved state, not from refresh assumptions.
- Complete reverse-QR TV pairing and real-device display authorization if that feature is approved for release.
- Complete live profile OAuth/OTP smoke testing and production project separation.
- The [last planned game](IMPLEMENTATION_PLAN.md#plan-for-the-remaining-games), Shape & Guess, needs a 3D shape builder, which does not exist yet. Doodle Dash sends its drawing with [stream actions](REALTIME_AND_DB.md#message-limits-and-failures), an optional `isStreamAction` on a game module. Mini-Golf and Bumper Blobs have their own small physics files and share the [aim controls](../src/games/AimControls.tsx) and [movement replay](../src/games/useFrameIndex.ts).