# Architecture

**Status:** Agreed target; implementation remains partial. The reviewed
database migration is applied only to the approved disposable test project;
real-service verification and cleanup scheduling are incomplete.

## Runtime and trust boundaries

The stack is Vite, React, TypeScript, Tailwind CSS, vanilla Three.js and
Supabase Realtime Broadcast, with Supabase Auth and Postgres functions and
policies for identity and room-setup boundaries. The owner approved these
managed services in place of the original no-database constraint; there is
no custom server or user-facing login.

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
| [Supabase Postgres](https://supabase.com/docs/guides/database) | Reserve unique room codes and manage room leases, membership, player queues and room phase. Database functions and policies enforce permissions and limits. | Schema applied and partly tested in the dedicated test project. Room and identity metadata are stored; decks, hands and gameplay snapshots are not stored in the database. |
| [Supabase Realtime Broadcast](https://supabase.com/docs/guides/realtime/broadcast) | Carry live public room/game updates and separate private hand updates between the host and participants. | Private channels configured and partly tested in the dedicated test project. Supabase transports messages; channel authorization must prevent other players from receiving a hand. |
| [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) | Help prevent automated anonymous account creation through Supabase Auth. | The test project uses a test key that always passes and must not be used publicly. Cloudflare may receive connection and browser information to assess challenges; its secret stays in Supabase Auth. |
| Scheduled cleanup | Remove expired room records and eligible inactive anonymous identities according to the agreed retention rules. | `pg_cron` schedules are installed in the approved test project and the first hourly run succeeded. The daily job and ongoing monitoring remain to be verified; Free-project pauses can delay cleanup. |
| Static web hosting | Serve the built app over HTTPS and route direct visits such as `/join/<CODE>` to the app. | Vercel Hobby is planned for separate beta and live projects; neither is deployed. The local rewrite configuration still needs provider verification. Deployment requires separate approval. |

The TV browser runs the authoritative game and the Three.js scene. Phones
and spectators use the web app without rendering 3D. Vite, React, TypeScript,
Tailwind CSS and Three.js are local application tools or libraries, not extra
hosted services. QR codes are generated in the app rather than by a hosted
QR service.
The join page can also decode room QR codes locally using ZXing after the
visitor requests camera access. Camera frames are not uploaded or stored.
Only same-origin room links are accepted; scanning fills the form and does
not submit it. The scanner releases the camera when it closes or the page is
hidden.

```mermaid
flowchart LR
  H["TV /host<br/>trusted host and authoritative state"]
  P["Phone /join/:code<br/>player controller"]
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
| `src/platform/components/three/` | Reusable TV scene pieces, loaded only by the host when needed. |
| `src/games/registry.ts` | Game IDs, categories, display metadata and playable/coming-soon status. |
| `src/games/color-clash/` | Everything specific to Color Clash: cards, rules, game types and its two views. |
| `src/games/color-clash/HostView.tsx` | Color Clash's TV game view and 3D presentation. |
| `src/games/color-clash/PhoneView.tsx` | Color Clash's phone controller and its game-specific state. |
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
loading/error boundary load a game's host view only on the host. Phone and
spectator routes must not load Three.js. Rules remain independently testable
from rendering and transport.

## Controller contract

Each game controller receives the current public state, its authorized private
state if any, connection/pending status and a typed `dispatch(action)` function.
The host alone validates actions. Controllers display pending, rejection and
reconnect states; they do not mutate authoritative state.

Widget vocabulary: `joystick`, `slingshot`, `tilt`, `text`, `vote`, `slider`,
`card-hand`, `dice-board`. Only `card-hand` is planned for v1. Others are
reserved design names, not implementation commitments or available controls.
