# Architecture

**Status:** `beta` (`20d5f8f`) is deployed to `beta-yayplay` with P01A,
P02–P08, UI/UX v2, and P10–P14 (isolated `/profile` auth, personal match
history, live Hall of Fame `/leaderboard`, and India DPDP `/privacy` notice).
The password-only closed beta uses the approved disposable `yayplay-testdb`
project with migrations `v1`–`v8` applied. Live beta `/profile` smoke testing,
physical TV, full 500-point match, and broader device coverage remain open.

## Approved target direction

The product and visual requirements live in
[PRD.md](PRD.md), [UI_UX_DESIGN.md](UI_UX_DESIGN.md) and
[GAME_DESIGNS.md](GAME_DESIGNS.md). They do not replace the app's technical
trust boundaries. Keep private Supabase Realtime for live play, anonymous
identities and server-enforced room membership. The target is hybrid: persist
completed results/history and recovery checkpoints in Postgres while using
Realtime for immediate live updates. This persistence and host-refresh
host-save recovery are planned, not implemented. The applied v3 migration
implements player-seat recovery. The v2/v3 migrations are applied to the
approved disposable test database. Review the proposed
[data contract](REALTIME_AND_DB.md#phase-2-data-contract) before any schema
or hosted changes. Build the shared/core platform first; game-specific implementations
are deferred.

## Device and role boundaries

Device type is not an authorization role. The approved product direction allows
hosting from a phone, tablet, laptop or TV, an optional TV/laptop shared
dashboard, and the host participating as a player from the same device. The
local app combines host authority and dashboard in `/host` and can bind a
host-only player seat to the same authenticated identity. The applied v2
schema adds `/display` as a distinct display-only role. The host/player flows
were exercised on beta; the separate display role still needs a real-device
hosted check.

The [launcher](IMPLEMENTATION_PLAN.md#arcade-launcher-and-dashboard-preview)
links `/display` to an authenticated read-only display session. It consumes validated
public room and game snapshots, not the host's rendered scene, private hand
channels or a player controller. Public means shared with admitted room
members, not published on the internet. Host authority and gameplay stay on
`/host`; a display disconnect cannot end or take over the room.

### Page navigation

The implemented route flow is shown in the
[page-navigation diagram](page-navigation.html). It distinguishes host, phone
and display journeys and shows where QR links return users to the join route.
It covers implemented routes only; planned profile, account and publication
routes are intentionally absent. A richer, interactive alternate is available
as the [Archify page-navigation and game-journey exploration](../.archify/architecture-page-journey-20261228-030657/architecture-DNFyFc/build-UkrClA/architecture.html).
That version is a generated local workspace artifact; `page-navigation.html`
remains the canonical tracked architecture reference.

| Route | Purpose | Current implementation |
| --- | --- | --- |
| `/` | Launcher, game catalogue and how-to overview | Entry point with links to host, join, display and leaderboard; Games and How to play are in-page sections at `/#games` and `/#how-it-works`. |
| `/host` | Host setup and authoritative room | Creates the room, shows code/QR and lobby, selects the game, starts it, renders the shared game/results and returns to the lobby or next round. An optional host-player seat remains on this route. |
| `/join` | Manual phone entry and seat recovery | Accepts the room code, name, color and player/spectator role, or an eight-character private recovery code. |
| `/join/:code` | Prefilled phone entry | Normalizes the URL code into the same join flow; QR scans generate this route but do not submit the join automatically. |
| `/display` | Separate public dashboard | Connects a TV/laptop display to an admitted room using its code, then shows only public lobby, board and standings states. |
| `/leaderboard` | Hall of Fame | Currently presents the future public-results destination. Public matches and profiles are not yet implemented. |
| Other paths | Not found | Returns the local not-found screen with a link to `/`. |

The room lifecycle intentionally remains inside `/host`, `/join` and
`/display` rather than moving through generic `/play`, `/rooms` or
`/code/:player/:key` URLs. Navigation is therefore not a substitute for
membership: the anonymous browser identity, verified room membership and
private channel authorization decide which state and controls a participant
receives. Player identifiers or seat-recovery credentials must not be placed
in public route segments because URLs can be copied, logged or retained in
browser history. Standalone `/games` and `/how-to-play` pages remain optional
sharing/navigation changes, while `/account` belongs to the planned isolated
profile boundary.

## Runtime and trust boundaries

The stack is Vite, React, TypeScript, Tailwind CSS, vanilla Three.js and
Supabase Realtime Broadcast, with Supabase Auth and Postgres functions and
policies for identity and room-setup boundaries. The owner approved these
managed services in place of the original no-database constraint; there is
no custom server or user-facing login today.

### Optional profile boundary (planned)

Preserve the per-tab anonymous client for all room activity. Create a separate
Supabase Auth client with its own storage key and isolated callback for
profiles. A profile is durable across sign-ins, not a second seat or a
replacement host. Nickname, avatar and appearance preferences persist locally
across guest visits; none proves ownership or restores a room seat. Keep profile sessions separate
from the shared dashboard and expose no account details in room messages.

Use the installed client for [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
and [email codes](https://supabase.com/docs/guides/auth/auth-email-passwordless).
The proposed `/profile` route handles sign-in, callback, history, withdrawal
and deletion. During play, complete Google sign-in in a separate window,
returning only a completion signal to the game. Require server confirmation
of both identities before associating results. If the browser blocks it,
keep the game tab intact and offer email or a later retry. Public match
details stay within `/leaderboard`. No new app server or package proposed.
Provider setup and no-charge mail delivery are unapproved dependencies.

YayPlay is a hobby project, not being built for sale. All services, including
development and test infrastructure, must be free or stay within no-charge
free tiers. Check current terms, quotas and overage billing before using a
provider. If zero-cost use cannot be established, stop and ask; do not enable
paid plans, add-ons, billable overages or automatic upgrades.

## Services and their purposes

These are the chosen services and their current status. Confirm current
free-tier terms and billing behavior before further use.

| Service | Purpose | Status and data boundary |
| --- | --- | --- |
| [Supabase Auth](https://supabase.com/docs/guides/auth/auth-anonymous) | Give each browser tab an anonymous identity without a user-facing login. The identity binds a participant to their room membership and private channels. | Enabled and partly tested in the dedicated Free test project. The session is stored in the browser tab; losing it means losing that seat. |
| [Supabase Postgres](https://supabase.com/docs/guides/database) | Reserve unique room codes and manage room leases, membership, player queues and room phase. Target: persist results/history and recovery checkpoints under reviewed access and retention rules. | V1-v4 are applied to the disposable test database. V2/v3 add room results, display/host seats and hashed player recovery verifiers; v4 adds validated avatar IDs to temporary members, participants and frozen match players. No deck, hand or gameplay snapshot is stored. Host/player flows passed a hosted round; post-v4 hosted gameplay and broader display coverage still require the dedicated smoke checks. |
| [Supabase Realtime Broadcast](https://supabase.com/docs/guides/realtime/broadcast) | Carry live public room/game updates and separate private hand updates between the host and participants. | Private channels configured and partly tested in the dedicated test project. Supabase transports messages; channel authorization must prevent other players from receiving a hand. |
| [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) | Help prevent automated anonymous account creation through Supabase Auth. | Future main/live keeps Turnstile. The disposable beta/testdb project currently disables it because its Vercel website is password-gated; this accepts direct-API abuse risk for test data only. |
| Vercel Routing Middleware | Gate closed beta pages before the static app loads. | Deployed with a server-only beta password and signed seven-day HttpOnly cookie. It runs with `YAYPLAY_BETA_ACCESS_REQUIRED=true`; the password is never shipped in public code. |
| Scheduled cleanup | Remove expired room records and eligible inactive anonymous identities according to the agreed retention rules. | `pg_cron` schedules are installed in the approved test project and the first hourly run succeeded. The daily job and ongoing monitoring remain to be verified; Free-project pauses can delay cleanup. |
| Static web hosting | Serve the built app over HTTPS and route direct visits such as `/join/<CODE>` to the app. | The Git-connected Vercel Hobby projects `beta-yayplay` and `yayplay` track `beta` and `main`, respectively. Beta is deployed at [beta-yayplay.vercel.app](https://beta-yayplay.vercel.app) from merge commit `b2387ba`; live has not been deployed. Direct routes, password protection and a hosted yUno round passed. Pushes to tracked branches can trigger deployments. |

Production promotion keeps the beta/testdb and live environments independent.
Advance the live database to the reviewed compatible schema before serving the
beta frontend on the main Vercel project. Production uses a separate Supabase
project, real CAPTCHA and no beta password/no-CAPTCHA flags. Verify RLS,
private Realtime, privacy copy, cleanup and forward-only recovery before broad
traffic; a Vercel rollback cannot undo a database migration.

The current `/host` browser runs the authoritative game and shared Three.js
scene. A player may also render a separate local Three.js hand from their own
authorized private state; other clients never render the host's scene or receive
that hand. The host browser is not inherently a TV: the product
target supports hosting from any supported device. Vite, React, TypeScript,
Tailwind CSS and Three.js are local application tools or libraries, not extra
hosted services. QR codes are generated in the app rather than by a hosted
QR service.
The join page can also decode room QR codes locally using ZXing after the
visitor requests camera access. Camera frames are not uploaded or stored.
Only same-origin room links are accepted; scanning fills the form and does
not submit it. The scanner releases the camera when it closes or the page is
hidden.

The beta password protects website requests on the beta project. It does not
protect direct calls to Supabase with its public URL and anon key. Disabling
Turnstile is therefore approved only for the disposable `yayplay-testdb`
project after the gate is verified. Main/live remains separate and keeps
CAPTCHA. The beta project accepts the remaining direct-API abuse risk; RLS,
private Realtime and room/identity limits remain required.

```mermaid
flowchart LR
  H["Any supported device /host<br/>trusted host and authoritative state"]
  P["Any supported device /join/:code<br/>player controller"]
  S["Remote spectator<br/>public-state viewer"]
  F["Supabase Postgres functions<br/>room and membership operations"]
  D[("Postgres<br/>room reservations and memberships")]
  R["Supabase Realtime<br/>private Broadcast channels"]
  H -->|"create room, verify membership"| F
  P -->|"join or reconnect"| F
  S -->|"join as spectator"| F
  F -->|"atomic reservation and membership"| D
  H <-->|"room:CODE:UUID and per-member topics"| R
  P <-->|"public and own private topics"| R
  S <-->|"public and own ingress topics"| R
```

Clients use an anonymous Supabase Auth session stored per tab. The database is
authoritative for room reservation, lease, membership, queue and room phase;
the host alone owns the deck, rules, turn order and game state in memory.
Phones submit intentions; the host checks membership, turn, card ownership,
action legality and game version, then publishes snapshots. Animation is
presentation only and never decides the result.

### Public and private data

- **Implemented locally, yUno exception:** a validated Wild Draw Four challenge reveals
  the challenged hand only to the eligible challenger on that player's
  authorized private output. The   The supporting transport is local and not hosted-verified. See
  [the implementation plan](IMPLEMENTATION_PLAN.md#p01a) for isolation,
  reconnect and review gates; the public board and other members never
  receive the reveal.
- `room:<CODE>:<ROOM_ID>` is **private to verified room members**, not publicly
  accessible: it carries only public lobby/game state, counts and revealed
  cards. Spectators receive this channel, not hands.
- Separate per-member ingress and per-game player outbound topics carry
  requests and host-to-that-player hands/results. Spectators have ingress
  topics but no private hand topics. A `playerId` field or event name is not
  access control. Realtime policies must enforce topic and direction using the
  authenticated identity and server-managed membership.
- A room's host may read all hands and can modify its own browser; this design
  does not prevent a dishonest host, stolen device/session, screen sharing,
  collusion or denial-of-service. Anonymous identities provide access control,
  not verified real-world identity. Never claim perfect anti-cheat.
- The browser's Supabase publishable/anon key is public configuration, not an
  authorization secret. Never expose a service-role key. Treat names and all
  incoming messages as untrusted; enforce limits and render names as text.
- Disable Realtime public access; fail closed if authorization, setup or
  subscription fails. Use free Cloudflare Turnstile and server-side creation
  limits; never automatically upgrade a paid plan. Authorization policies,
  functions and cleanup require review and live disposable-project tests.
- Room and game UUIDs isolate reused codes and later hands. Realtime caches
  access, so leaving does not promise immediate forced revocation; stop
  publishing hands to released members and use a new room for an unwanted
  visitor. Previously received information cannot be recalled.

See [REALTIME_AND_DB.md](REALTIME_AND_DB.md) for topic permissions, event
contracts and lifecycle. Room setup, joins and anonymous identity creation
write to Postgres/Auth; room-phase transitions and lease renewal also write
room metadata, while live game actions and snapshots do not. Broadcast is not
a durable log. Refreshing or closing the host destroys the game.

## Planned folder structure

This is the agreed target, not the current on-disk layout. Moving the partial
code is part of the build.

| Path | Responsibility |
| --- | --- |
| `src/main.tsx` | Start the app and load the shared platform shell. |
| `src/platform/App.tsx`, `src/platform/index.css` | Shared app shell, navigation and styles. |
| `src/platform/pages/` | Landing, host and join pages; the join page also supports spectators. |
| `src/platform/lib/` | Shared room codes, identity, CAPTCHA, Realtime and room connections. |
| `src/platform/types/` | Shared room and platform contracts. |
| `src/platform/components/lobby/` | Shared lobby and game-picker components. |
| `src/platform/components/controllers/` | Reusable phone controls, including the card-hand widget. |
| `src/platform/components/three/` | The host table and a separately loaded private player-hand scene. |
| `src/games/registry.ts` | Game IDs, categories, display metadata and playable/coming-soon status. |
| `src/games/yuno/` | yUno's source folder. Its catalogue ID is `yuno`, distinct from the unique ID assigned to each live match. |
| `src/games/yuno/HostView.tsx` | yUno's TV game view and 3D presentation. |
| `src/games/yuno/PhoneView.tsx` | yUno's phone controller and its game-specific state. |
| `src/tests/`, `tests/` | Focused unit tests and separate integration/browser tests. |
| `supabase/` | Supabase configuration and reviewed database migrations. |

Each implemented game gets its own folder under `src/games/`. Categories are
registry metadata, not extra folder levels. Coming-soon games need no empty
folders or playable routes. A game's TV and phone views are separate files in
that game's folder; separate host/phone subfolders are unnecessary unless the
game grows enough to need them.

The platform owns shared room and screen infrastructure; games own their
rules, game-specific state and presentation. Reusable controls stay in the
platform rather than being copied between games. `React.lazy` and a visible
loading/error boundary load a game's host view only on the host. The private
player hand loads its own Three.js scene only when needed and has a usable 2D
fallback. The join form, spectators and display-only board do not need that
scene. Rules remain independently testable from rendering and transport.

## Controller contract

Each game controller receives the current public state, its authorized private
state if any, connection/pending status and a typed `dispatch(action)` function.
The host alone validates actions. Controllers display pending, rejection and
reconnect states; they do not mutate authoritative state.

Widget vocabulary: `joystick`, `slingshot`, `tilt`, `text`, `vote`, `slider`,
`card-hand`, `dice-board`. Only `card-hand` is planned for v1. Others are
reserved design names, not implementation commitments or available controls.
