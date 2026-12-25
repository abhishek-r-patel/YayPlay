# YayPlay implementation plan

## Status and instructions

- **Build status: in progress.** The owner said to start the build. Hosted
  changes and tests still require a named disposable project and explicit
  project-specific approval; deployment requires separate approval.
- This file is the ongoing source of the implementation plan. Update it when
  planning a subsequent build, recording decisions, changed scope, open
  questions and the current status. Keep proposed, approved, implemented and
  verified work distinct.
- The decisions in this document were agreed in the planning conversation.
  They are not evidence that the app, policies or integrations work yet.
- The owner approved Git initialization and creation of an empty private
  GitHub repository, followed by the proposed initial baseline commit and its
  push to `main`. Preserve existing work and obtain separate approval before
  further commits, pushing, deleting or overwriting unrelated work.

## Current state

The host and join routes are wired to the game, identity and room coordinators,
including private hands, CAPTCHA, lobby, reconnection attempts and TV/phone
views. A mocked host, two-phone and spectator flow has played a draw and
retried a lost confirmation without repeating it. A separate mocked two-phone
flow with shortened test hands exercised a last-card call, winner and return
to the lobby. This is local
implementation. Hosted tests also exercised real service connections and
selected authorization rules, but do not prove cross-network devices or
complete authorization. Recovery, provider limits and full gameplay still
need the verification gates below.

The latest `npm test` passed 62 tests, including ten-player setup and turn
advance. `npm run build` passed its TypeScript
check and production build, and the isolated Chromium suite passed 17 tests:
local fonts, accessible icons, code entry, QR scanner states, enlarged text, missing
configuration, the WebGL fallback, winner animation with reduced motion and
Wild color selection. The Three.js host chunk triggers Vite's
size warning. A fresh
isolated PostgreSQL database compiled the draft migration and passed synthetic
authorization, cleanup, Unicode-name, reconnect and RLS insert checks; an
availability check also waited for a concurrent room renewal. A separate fresh
local database passed concurrent last-seat admission and room-code collision
tests. These tests use
simulated Supabase schemas. In the approved disposable project, the reviewed
migration was applied and private-only Realtime, presence, anonymous sign-in
and test-only CAPTCHA were enabled. The guarded real-service integration test
passed after an initial channel error and verified hand isolation, send
permissions, presence and stale-game subscription denial. A separate hosted
browser test passed with a host, two players and a spectator, including a draw,
phone refresh, last-card call, winner and return to the lobby. Two earlier
full-game attempts exposed incorrect test waits and lobby expectations; those
were corrected before the passing run. The extended real-service integration
test also passed: an old, still-connected game channel did not receive a new
game's hand. A subsequent hosted rerun after shared UI changes passed the full
game and recovered from one stale-state rejection. The bounded test retry
refuses to treat an already-visible stale notice or a rate-limit error as a new
stale rejection. The phone's error notice had no way to dismiss it after
recovery; a dismiss control was added afterward and its focused browser test
passed. The full hosted game has not been rerun with that control. Recovery
and broader cases remain unverified. At the last capacity check the test
project had 29 recent tracked test identities. This count is only a
conservative proxy for the 30-per-hour sign-in limit, not the provider's
exact usage; a fresh four-identity test must wait and recheck before starting.
The approved
test project has cleanup schedules, but no public deployment has been performed. The winner entrance now
includes a restrained shake; a headless Edge check of the built stylesheet
confirmed horizontal movement and that reduced motion disables it. The
complete winner screen still needs real-device and cross-network testing.

The owner chose a lean documentation set after comparing Homeish: the six
existing `docs` files, this plan, a short root `README.md` and root
`AGENTS.md`. The six specifications were reconciled with the agreed decisions
while the build remained paused. The owner approved creating the root files;
they now contain project facts, commands and links to the governing documents.
The README identifies `npm ci` as not rerun in the latest verification.

### Test and live configuration

The owner requested separate local test and live environment files and
approved using the test file for both the app and hosted tests. Implemented:
`npm run dev:testdb` uses Vite's test mode and rejects a different Supabase
project; the Windows hosted-test commands load `.env.testdb.local` with Node
and retain the existing project-confirmation and test-CAPTCHA guards. The
user-owned environment file was not edited. The app's public test settings
resolve successfully; hosted-test discovery also succeeds with explicit
confirmation supplied separately. A hosted game has not yet been rerun with
the new commands. Node and Vite allow existing process variables to override
file values; keep live settings out of common files and see the testing guide.

Alternatives considered: keep setting every value in PowerShell, which is
repetitive; use the existing Vite mode and Node environment-file support,
which needs no dependency and keeps the existing test-only checks.
Changed paths: `package.json`, `vite.config.ts`, `playwright.config.ts`,
`tests/realtime.integration.test.ts`, `tests/integrationConfig.ts`,
`src/tests/testdbConfig.test.ts`,
`README.md`, `docs/TESTING_AND_DEPLOYMENT.md`, and this plan.

### Proposed GitHub and Vercel deployment

**Status: repository preparation started; deployment is not approved.** The owner
chose one new private GitHub repository, separate `beta` and `main` branches,
two Vercel projects (`beta-yayplay` and `yayplay` respectively), and a
separate Free Supabase project for live if the account has capacity. Plan
both, but verify beta before deploying main. The owner will sign in where
needed. With explicit approval, Git was initialized locally, the private
GitHub repository was created and added as `origin`, and the initial baseline
was committed and pushed to `main`. Local and remote `main` matched after the
push. The `beta` branch was created locally for the approved hosting changes
but has not been pushed. No Vercel project, Supabase setting or deployment
has been changed.

The owner chose real CAPTCHA for the internet-accessible beta. Switching the
existing test database from the always-passing test CAPTCHA means the current
hosted automated integration and browser tests cannot sign in using their
test token. Preserve the tests and their safeguards; use local automation and
manual beta sign-in testing while a separate safe automated target remains
an open gap. Do not introduce a public bypass or toggle beta to insecure
settings to make tests pass. Supabase Free generally permits two active free
projects, subject to account and organization limits; verify actual capacity.

1. **Prepare the repository.** Git was initialized on `main`, and the empty
   private repository was connected. `.gitignore` now excludes Supabase CLI
   temporary files; checks confirmed the local test environment and temporary
   link metadata are ignored. A local redacted scan reported no secrets in 77
   Git-eligible files at that point. The personal pre-commit secret-scan hook
   was installed and verified, and the staged scan passed before the approved
   initial commit. The approved push to the private repository was verified.
   Ask separately before further commits or pushes and propose their contents
   and messages for approval. Never stage private `.env` files, local
   credentials or generated output; review the placeholder-only
   `.env.example` before including it. Alternatives: keep only local files, or use one private
   repository; the latter supports the requested Git-connected deployments.
   Planned paths: inspect `.gitignore`, `AGENTS.md`, `README.md`,
   `package.json`, `package-lock.json`, `src/`, `tests/`, `supabase/` and
   `docs/`; edit `.gitignore` only if the inspection identifies a necessary
   protection, and update this plan and `README.md`. Do not edit environment
   files or applied migrations.
2. **Prepare static hosting.** With approval, local `vercel.json` was added
   for Vite SPA deep links; local pattern tests cover page routes and missing
   asset exclusions. Actual Vercel routing, static assets and missing assets
   remain unverified until an approved deployment. Configure Vercel
   projects separately, each with its intended production branch and its own
   public `VITE_` values. Disable or safely restrict other branch and preview
   deployments per project; confirm the actual Vercel controls before
   connecting Git, because a connection can automatically deploy. Avoid
   assuming an unlisted beta URL is private. Alternatives: one Vercel project
   with previews, or two projects; two preserve the owner's chosen separation.
   Paths created: `vercel.json` and `src/tests/vercelRoutes.test.ts`. Edit
   `README.md`, `docs/ARCHITECTURE.md`, `docs/TESTING_AND_DEPLOYMENT.md`, and
   this plan. No additional dependency is planned.
3. **Configure and verify beta.** After explicit project-specific approval,
   create a free real Cloudflare Turnstile widget for the stable beta domain
   and change CAPTCHA settings only on the approved test project. The site key
   goes to beta's Vercel settings; the secret stays in Supabase Auth. Verify
   site URL, hostname, private Realtime policies, Auth limits, cleanup jobs,
   and production/preview environment separation. Check expected changes to
   local development and hosted tests before the switch. Deploy only after
   explicit approval, then test direct links, QR, sign-in failure, two phones,
   spectator, hand isolation, reconnect, complete game, and separate networks.
   Use synthetic data and monitor free quotas. If a security or quota check
   fails, stop and leave main untouched. Alternatives: deploy with the existing
   test CAPTCHA or use a real widget; only the real widget is acceptable for
   an internet-accessible beta. Planned paths: update
   `docs/TESTING_AND_DEPLOYMENT.md`, `docs/ARCHITECTURE.md`, and this plan;
   no migration edits. Hosted changes and rollback steps require separate
   project-specific approvals.
4. **Prepare and release live only after beta sign-off.** Confirm Free-project
   capacity and owner approval before creating a separate live Supabase
   project. Review the existing versioned migrations and their cleanup scope
   for that target; do not assume the test-project schedule or deletion
   privileges are suitable for live. Agree safe backup, retention, privacy,
   rollback and monitoring before any live schema or cleanup changes. Set a
   separate real CAPTCHA and private Realtime, use live-only public Vite
   settings, and verify isolation from beta. Record deployed commit and schema
   versions. Separately approve main deployment, then check direct URLs, QR,
   auth, separate-network play and quotas without destructive production
   tests. Alternatives: share beta's database or separate projects; separate
   projects avoid mixing real users and test data. Planned paths: review
   `supabase/migrations/20261225000000_yayplay.sql` and
   `supabase/migrations/20261226000000_yayplay_cleanup_schedule.sql`; never
   edit applied migrations. Update `docs/REALTIME_AND_DB.md`,
   `docs/ARCHITECTURE.md`, `docs/TESTING_AND_DEPLOYMENT.md`, `README.md`, and
   this plan. If new SQL is required, define its exact new migration path and
   obtain a separate review and approval before implementation.

Rollback must identify a known frontend version and its compatible database
schema; a Vercel rollback does not undo database changes. Do not delete projects
or data as a rollback shortcut. Confirm exact Vercel branch filters, supported
Free-plan controls, backups and account quotas during planning rather than
assuming they exist. A fresh plan review identified these gaps plus preview
environment isolation and asset-fallback checks; they remain execution gates,
not evidence of verification.

The reviewed migration is applied to the approved disposable project only.
Do not edit either applied migration; future SQL changes require a new migration.
Earlier database-review findings prompted bounded cleanup and lifecycle locking.
Broader private-channel authorization, provider
CAPTCHA/rate limits and free-tier operations remain release gates.

CLI access to the approved test project works. After owner confirmation,
the migration and test-only Auth and Realtime settings were applied and read
back successfully. The CAPTCHA test key always passes and must not be used in a
public release. Organization plan lookup was denied; the owner confirmed that
the organization is on the Free plan. `pg_cron` was installed with owner
approval. Permanent cleanup scheduling was reviewed and installed in that
test project. The first hourly cleanup run succeeded; the daily history job's
first scheduled run and ongoing monitoring remain to be verified.
The database-safety reviewer recommends keeping scheduler setup separate,
verifying a least-privilege execution role, testing cleanup with synthetic
identities first, retaining only this job's bounded run history and verifying
an exact-job rollback. The approved schedule is installed in the test project.
Read-only inspection found cron preloaded with background workers disabled.
An owner-approved temporary job successfully switched to a restricted
`NOLOGIN` role and checked cleanup-function execution permission, without
calling cleanup. Its exact job and role were removed and their absence
verified; the extension remains installed and its test run history remains.
Before the approved rollback test, the test project had 28 tracked synthetic
identities, no tracked identities older than 30 days and no remaining room
records. The test created one additional synthetic identity, temporarily
marked it old, verified cleanup selected only that identity, then forced a
rollback and confirmed the identity was restored.

### Proposed disposable-project scheduler verification

The temporary test below was approved and completed separately from the later
approval of the permanent schedule. The migration and cleanup function are in the
`postgres` database, owned by `postgres`. The Free project can pause, and
hourly execution cannot be guaranteed.

1. **Done:** With explicit test-project approval, install `pg_cron`, create one
   `NOLOGIN` cleanup runner role with only schema usage and cleanup-function
   execution, and allow the job owner to switch to it. Create one named,
   short-lived test job that switches to the runner and checks its execution
   privilege without invoking cleanup or deleting identities.
2. **Done:** Verify the job's database, role, run and result without logging
   identities. Remove only that exact test job and role, including its grant.
   Leave the extension installed; no permanent cleanup job is created.
3. **Partly done:** The synthetic cleanup test passed in a rolled-back
   transaction. The owner approved a reviewed schedule and scoped automated
   deletions in `yayplay-testdb` only, conditional on safety review and local
   tests. A proposed hourly cleanup uses a restricted runner; a separate
   daily job removes only these jobs' run records older than seven days. The
   second job can retain history even if cleanup fails. Monitor both jobs,
   since a failing retention job cannot bound its own history. A 30-second
   timeout must roll back a run, not partially delete data.

   The earlier named-job design could not safely lock the provider-owned
   `cron.job` table. The owner approved a private table containing only job
   IDs. The revised migration creates unnamed jobs, avoiding named-job
   replacement, and stores their returned IDs in that table. Retain the IDs
   until history is handled, and verify each job's owner, database, schedule
   and command before unscheduling. The revised migration passed safety review,
   local simulated tests, and hosted rollback tests and was applied to the
   approved test project. Both job IDs, owners and schedules were read back.
   The first hourly run succeeded at 19:00 UTC on 2026-12-25; the first daily
   history run and ongoing monitoring remain unverified.

**Alternatives considered:** running cleanup with broad owner privileges is
simpler but grants more power than needed. A separate service adds ongoing
cost and infrastructure. Purging history in the cleanup transaction fails to
bound it when cleanup repeatedly fails. Named jobs may overwrite an existing
same-name job, and the migration role cannot lock the provider's table. Two
unnamed jobs with a private ID registry avoid those problems, subject to
provider verification.

Files: created and applied
`supabase\migrations\20261226000000_yayplay_cleanup_schedule.sql`; edited
`docs\REALTIME_AND_DB.md`, `docs\TESTING_AND_DEPLOYMENT.md` and
`docs\implementation_plan.md`. The previously applied migration remains
unchanged. Test role permissions, exact command behavior, failure rollback,
schedule metadata and scoped history retention before relying on the jobs.
Approval is limited to the disposable test project and the stated retention.

## Goal and boundaries

Build a web party-game platform for a TV or laptop host and phone controllers.
Friends can join from the same flat or different cities using a six-character
room code. YayPlay is the owner's hobby project and is not being built for
sale. Color Clash is the only playable game in this phase.

- Use Vite, React, TypeScript, Tailwind CSS, vanilla Three.js and Supabase
  Realtime Broadcast. See [ARCHITECTURE.md](ARCHITECTURE.md#services-and-their-purposes)
  for each planned service, its purpose and undecided infrastructure.
- Use a shared `src\platform\` folder and one folder per implemented game
  under `src\games\`. A game's TV and phone views are separate files within
  that game folder, not separate subfolders. Categories live in the registry.
- The host browser owns the live deck, hands, rules and turns in memory. Phones
  and spectators do not render 3D. No game state or hands are persisted.
- Use Supabase anonymous Auth, Postgres functions and policies, and private
  Realtime channels. These managed services replace the original no-database
  constraint by owner decision; there is no custom server or user-facing login.
- Use only services that are free or used entirely within a no-charge free
  tier, including development, testing, hosting and integrations. Verify
  current terms, quotas and whether overages can be charged before using a
  service; do not assume a free allowance guarantees a zero bill.
- Never enable a paid plan, paid add-on, billable overage or automatic upgrade.
  If a required service cannot remain free, stop and ask rather than spending
  money or silently weakening privacy, security or tests.
- Build and test only. Do not publicly deploy, expose a local server or make
  production changes as part of this phase.
- The host is trusted and can inspect or change its own in-memory game. The
  design does not prevent a compromised device, collusion or screen sharing.

## Agreed product behavior

### Routes and game shelf

- `/`: landing page with **Host on TV** and **Join with Code**.
- `/host`: TV lobby, room code, QR, connected players, game picker and game.
- `/join` and `/join/:code`: phone join flow, lobby, player controller or
  spectator view. The QR links to the current app origin and `/join/<CODE>`.
- The central registry contains Color Clash under Cards, playable by 2-10
  players. All other games are visibly locked and have no dead routes:
  - Cards: Bluff / Cheat, Cabo.
  - Action & Physics: Bumper Blobs, Hot Potato Meteor, Bomb Pass.
  - Bluffing: Bomb Defuse, Pass the Poison.
  - Precision: Mini-Golf Showdown.
  - Creative & Trivia: 3D Pictionary.
  - Board & Dice: Ludo Blitz.

### Codes, names and sessions

- Generate six characters with `crypto.getRandomValues` and the exact alphabet
  `ABCDEFGHJKMNPQRSTUVWXYZ23456789`, without modulo bias. Display `XXX - XXX`.
- Reserve codes atomically in the database. Retry a collision with a fresh
  browser-generated code up to ten times, then show an error. Reuse an expired
  code only with a new room UUID; expiry is enforced even before cleanup.
- The join input uppercases and strips disallowed characters and stops at six.
  Validate the resulting code again at the server boundary.
- A name is mandatory for players and spectators: trim surrounding whitespace,
  require 1-24 characters and display it as text. Duplicate names are allowed
  and must be visually distinguishable. Players choose an avatar color.
- Keep `{ playerId, name, color, roomCode }` and the anonymous Auth session in
  per-tab `sessionStorage`. Reconnect only to the same authenticated identity.
  If the session is lost, explain that the previous seat cannot be recovered
  and let the visitor explicitly rejoin as a new participant. Multiple sessions
  using the same anonymous identity represent one seat, not multiple seats.

### Admission, spectators and the queue

- Anyone with the code may join; knowing the code is not proof of identity.
  There is no kick or ban feature. If an unwanted visitor learns the code, the
  host can end the room and create a new one with a fresh code.
- A room has at most 10 player seats and 20 spectator places. Waiting player
  requests count toward the spectator limit. Reject a full spectator room with
  a clear message.
- A player request can take an open lobby seat. If the game is underway or all
  player seats are occupied, admit the requester as a spectator and queue them.
  A spectator can request or withdraw a next-game seat.
- Keep connected existing players first. Fill open seats automatically from
  the queue, earliest connected request first. A disconnected requester keeps
  their position during the grace period but does not block connected people.
  Spectators who have not requested a player seat stay spectators.
- Hold a disconnected lobby player or spectator place for 60 seconds, then
  release it. On return to the lobby, release disconnected game-player seats.
  Someone reconnecting after release can join or queue again if space remains.
- During an active game, a disconnected player's seat and hand remain reserved.
  Only authenticated membership and the host's verified per-member connection
  observation may drive seat transitions; never trust a claimed ID in a message.

### Host and room lifecycle

- The host alone starts a game and can **End Game**, returning everyone to the
  lobby without declaring a winner. It can also end the room and create another.
- The host renews a five-minute room lease every 30 seconds. Enforce expiry in
  room operations and authorization, independently of scheduled cleanup.
- A temporary host connection loss can recover while its page and in-memory
  state remain alive and the lease has not expired. Show an unreachable or
  reconnecting state while the outcome is uncertain.
- Refreshing or closing the host destroys the game. A returning host page
  creates a new room rather than inventing recovery; where possible it closes
  the previous room belonging to that same host identity. If the page vanishes
  without notice, explain confirmed expiry once it is established.
- Browser sleep or throttling can cause a lease to expire. Keep this limitation
  visible; never imply recovery after expiry or promise a latency target.

## Color Clash rules

### Deck and turns

- Use 108 uniquely identified cards: each of red, blue, green and yellow has one
  zero, two each of 1-9, Skip, Reverse and Draw Two; add four Wild and four
  Wild Draw Four cards. Shuffle, deal seven per player, choose the first player
  randomly and start with a number card. Return an unsuitable opening card to
  the draw pile and reshuffle.
- Play a card matching the active color, number or symbol, or play a Wild. A
  Wild does not make a colored card match by kind. Choose a Wild's next color
  in the phone modal before submitting the play.
- Wild Draw Four is always playable and cannot be challenged. Draw Two and
  Wild Draw Four make the next player draw the required number and lose their
  turn. Penalties cannot be stacked or redirected. Skip skips the next player;
  Reverse changes direction and, with two players, acts as Skip.
- Drawing one card immediately ends the turn, even if the drawn card is playable.
  There is no draw-then-play or pass action.
- If the draw pile empties, preserve the top discard and shuffle the other
  discards into the draw pile. If cards are still unavailable, draw as many as
  possible; a penalty target still loses their turn.

### Last card, timers and winning

- When a play leaves exactly one card, open a five-second window on the host's
  clock. Only that player can call last card. The turn and card effect wait.
  If the call arrives before the deadline, continue; otherwise that player
  draws two and the original card effect resolves. The window is not extended
  by disconnection, and no one else may call on the player's behalf.
- Playing the final card wins after its effects complete. For example, a final
  Draw Two still makes the target draw and skip before the game finishes.
  There is no last-card call when going from one card to zero.
- For a disconnected active player, auto-skip after 60 seconds from the later
  of turn start or disconnect. Pause disconnected-player timeouts while all
  players are disconnected.
- Before each game, the host may enable a 30-, 60- or 90-second turn timer;
  it is off by default. When enabled, expiry skips without drawing. Pause that
  timer while its player is disconnected and resume its remaining time on
  reconnect; use the separate disconnect timeout while disconnected. If time
  expires while a Wild picker is open, close it without playing the card.
- Show the winner and remaining players ordered by card count; equal counts
  share a position. No multi-round scoring is included.

## Architecture and security

### Authoritative state and topics

The database is the source of truth for room reservations, lease, membership,
roles, queue and lobby/game lifecycle. Trusted host-only functions transition
room lifecycle and seats; room rows never store hands or gameplay snapshots.
The host is the source of truth for the in-memory game and observed connection
state. On disagreement or an unavailable membership service, disable affected
actions and reconcile rather than inventing success.

All Realtime topics are private and include the room UUID:

| Topic | Who reads | Who publishes | Purpose |
| --- | --- | --- | --- |
| `room:<CODE>:<ROOM_ID>` | Host and admitted members | Host | Public snapshots |
| `room:<CODE>:<ROOM_ID>:join` | Host and admitted members | Admitted members and host | Untrusted hints and public sync requests |
| `room:<CODE>:<ROOM_ID>:in:<USER_ID>` | Host and that member | That member | Presence, requests and player actions |
| `room:<CODE>:<ROOM_ID>:out:<USER_ID>:<GAME_ID>` | Host and that player | Host | That player's hand and action results |

Spectators get no private hand topic. Host validation rejects spectator actions.
Per-member ingress topics bind the sender through authorization, not JSON.
The per-game outbound topic prevents an old game's subscription receiving a
later game's hand. Server membership and role must be checked before publishing
private state.

Realtime caches authorization while a connection is active. Leaving a room is
not a promise of immediate forced revocation of a cached subscription. The host
must stop publishing private data to a released participant, and a new room
uses new topics. Already received information cannot be recalled. There is no
claim that an unwanted visitor can be kicked out of a known code.

### Contracts, rate limits and failure handling

- Validate all outside input and closed event shapes, size, room/game identity,
  actor, role, card ownership, turn and action legality. Do not log names, hands,
  tokens or secret values. Never expose a service-role key to the browser.
- Serialize host actions. Use action IDs and expected state versions to prevent
  duplicate effects and reject stale actions. Acknowledgements and complete
  snapshots carry versions; apply each stream monotonically and disable actions
  when the public and private versions do not agree.
- Resend snapshots on sync or reconnect. Limit action attempts to two per second
  per participant with burst four, and sync requests to one per second. Keep
  messages within the documented 8 KiB application budget; test worst-case
  hands and use a compact representation or bounded reassembly if needed.
- Coalesce broadcasts and handle rate limits with bounded backoff. An action
  remains pending until confirmed or explicitly rejected/timed out. Show
  authorization, connection, timeout, invalid action and quota failures.
- Supabase Free currently documents 200 concurrent connections, 100 messages
  per second and two million Realtime messages per month per project. These
  limits and message fan-out must be checked at implementation time; they are
  shared across rooms and do not guarantee any number of simultaneous parties.
  Do not auto-upgrade or weaken provider safeguards if limits are reached.
- Use Supabase Auth's native Cloudflare Turnstile support for anonymous sign-in.
  Use the free Turnstile tier; challenges can sometimes be visible. The public
  site key may be configured in the app, but the provider secret stays in the
  Supabase project. Limit successful room creations to three per anonymous
  identity per ten minutes; collision retries do not count. CAPTCHA and
  provider limits supplement this limit, but do not guarantee abuse prevention.

### Retention

Use a dedicated YayPlay Supabase project. While it is running, scheduled bounded
cleanup should remove expired room records and names approximately hourly.
Delete only identifiable YayPlay anonymous identities after 30 days of
inactivity, excluding identities associated with active rooms. Never delete
non-anonymous users or another app's data. Safely handle identities created
but not fully registered. If safe ownership or cleanup cannot be established,
stop and report the release blocker rather than deleting uncertain accounts.
Free-project pauses mean cleanup timing cannot be guaranteed.

## UI and accessibility

- Host: widescreen layout with TV safe margins, prominent monospace code, QR,
  player colors/names, connection state and a categorized locked game shelf.
- Lazy-load the host's Three.js scene: circular table, spinning discard, active
  color and direction cues, avatars and counts, and active-player spotlight.
  Draw Two, Wild Draw Four, Reverse and win get restrained effects. Respect
  reduced motion and provide equivalent readable information as overlays.
- If WebGL or the 3D scene fails, show a warning and an accessible 2D board.
  Continue the game without rendering 3D on a phone.
- Phone: portrait-first horizontal touch card hand; label every card, highlight
  playable cards, dim unplayable cards, provide Draw and Last Card controls,
  a named-color Wild picker and a clear turn banner.
- Support keyboard operation, visible focus, accessible modal behavior,
  screen-reader status, at least 44 CSS-pixel targets and non-color cues. Show
  loading, empty, pending, disconnected, invalid, denied and error states.

## Implementation phases and paths

The owner has said to start. Paths below are relative to the project root.
Read each existing file before editing; integrate existing work and do not
discard unrelated changes.

### 1. Scaffold, configuration and project instructions

Implemented: `package.json`, `package-lock.json`, `.gitignore`, `.env.example`,
`index.html`, `tsconfig.json`, `vite.config.ts`, `src\vite-env.d.ts`,
`src\main.tsx`, `src\platform\App.tsx`, `src\platform\index.css`,
`AGENTS.md`, `README.md` and `playwright.config.ts`. The README marks the
dependency installation command as not rerun in the latest verification.

The approved `@playwright/test` and Supabase CLI npm packages and a local
test browser are installed; do not install globally. Other dependencies include
React, Three.js, Supabase JS, Vite, Tailwind, TypeScript, Vitest and
`qrcode.react`. `qrcode.react` is ISC-licensed; TypeScript and Playwright are
Apache-2.0; the other listed packages are MIT-licensed. Pin compatible versions
in the lockfile. Only placeholder public configuration belongs in the example
environment file; no real credentials belong in source or chat.

**Alternatives considered:** use native browser navigation instead of adding a
routing package; use a local QR package instead of sending room codes to a
hosted QR service.

### 2. Room security and transport

The initial and cleanup-schedule migrations are applied to the approved test
project; neither may be edited in place. The following platform-file moves
and their initial implementations are complete:

| Previous path | Current path |
| --- | --- |
| `src\types\room.ts` | `src\platform\types\room.ts` |
| `src\lib\roomCode.ts` | `src\platform\lib\roomCode.ts` |
| `src\lib\supabase.ts` | `src\platform\lib\supabase.ts` |
| `src\lib\realtime.ts` | `src\platform\lib\realtime.ts` |

Created `src\platform\lib\hostRoom.ts`, `src\platform\lib\clientRoom.ts` and
`src\platform\lib\captcha.ts`, `src\platform\lib\protocol.ts`, plus
`src\platform\components\lobby\HumanCheck.tsx` for the shared verification
widget.

Use atomic, host-authorized and least-privilege database operations for
reservation, admission, queue transitions, lifecycle, lease and cleanup.
The SQL received database-safety review before application. Future changes
require a new reviewed migration and appropriate approval.

**Alternatives considered:** public topics with target IDs cannot protect hands;
UUID-scoped private topics and server-enforced membership provide the needed
boundary. Configuration errors are preferable to an insecure user-facing mock.

### 3. Rules, controllers and presentation

The initial `src\games\registry.ts`, game and lobby implementations and the
following moves are complete; broader gameplay verification remains:

| Previous path | Current path |
| --- | --- |
| `src\games\cards\color-clash\types.ts` | `src\games\color-clash\types.ts` |
| `src\games\cards\color-clash\deck.ts` | `src\games\color-clash\deck.ts` |
| `src\games\cards\color-clash\logic.ts` | `src\games\color-clash\logic.ts` |
| `src\components\lobby\GamePicker.tsx` | `src\platform\components\lobby\GamePicker.tsx` |
| `src\components\lobby\PlayerList.tsx` | `src\platform\components\lobby\PlayerList.tsx` |

Created `src\games\color-clash\authority.ts` for serialized, idempotent game
actions, `src\games\color-clash\wire.ts` for bounded private-hand encoding,
`src\games\color-clash\HostView.tsx` and
`src\games\color-clash\PhoneView.tsx`;
`src\platform\components\controllers\CardHandPad.tsx`,
`src\platform\components\three\TableScene.tsx`,
`src\platform\App.tsx` for the landing page,
`src\platform\pages\HostPage.tsx` and `src\platform\pages\JoinPage.tsx`.
Affected imports were updated.

Keep rules independent of rendering and network delivery. Lazy-load HostView
and dispose Three.js resources when the scene unmounts.

**Alternatives considered:** one folder per game keeps its related views and
rules together without premature host/phone subfolders. Direct Three.js meets
the scene requirements without another rendering framework; a 2D fallback
keeps the game usable when WebGL is unavailable.

### 4. Tests and documentation

Expanded `src\tests\roomCode.test.ts`, `src\tests\deck.test.ts`
and `src\tests\logic.test.ts`. Created `src\tests\authority.test.ts`,
`src\tests\captcha.test.ts`, `src\tests\clientRoom.test.ts`,
`src\tests\hostRoom.test.ts`, `src\tests\protocol.test.ts`,
`src\tests\wire.test.ts`, `src\tests\realtime.test.ts`,
`tests\realtime.integration.test.ts` and `tests\app.e2e.spec.ts`. Update the
existing `docs\PRD.md`, `docs\ARCHITECTURE.md`,
`docs\GAME_DESIGN_COLOR_CLASH.md`, `docs\REALTIME_AND_DB.md`,
`docs\TESTING_AND_DEPLOYMENT.md` and `docs\UI_UX_DESIGN.md` to reflect agreed
behavior, implementation status and verified results. The realtime document
owns database/API contracts and retention; the testing and design documents
own setup, operations, accessibility and owner-walkthrough checklists. Keep
the README current with actual, verified commands and configuration names.

**Alternatives considered:** unit-level transport simulations keep fast tests
independent of a network; a designated disposable project is still required
for real authorization, concurrency and Realtime integration tests.

## Verification gates

1. Unit-test exact deck composition, unique IDs, opening card and shuffle;
   legal and illegal plays, ownership, all effects, two-player Reverse, no
   stacking, immediate draw, last-card call/expiry, winning effects, draw
   exhaustion, reshuffle, optional timers, disconnects and ties.
2. Test code normalization and alphabet, collision retries and stale or
   duplicate actions. Use a controllable clock for all deadlines.
3. Test room and queue transitions, full limits, names, session loss, host
   refresh, per-member presence, snapshot ordering, reconnect and explicit
   errors. Verify worst-case message sizes and free-tier rate handling.
4. In the approved disposable project, test concurrent code reservations and
   seat races; unauthorized subscriptions and publishes; spectator actions;
   attempts to access another player's hand; stale room/game topics; cleanup
   scoping; room expiry; CAPTCHA success and failure; and Realtime settings.
   Never assume policies work merely because the UI hides a control.
5. Run repeatable browser tests with independent host, player and spectator
   contexts. Check complete gameplay, touch-sized controls, keyboard behavior,
   reduced motion, TV/mobile layouts and the visible WebGL fallback. Verify
   that phone and spectator routes do not load Three.js or the host scene.
   The free project's sign-in and Realtime quotas apply to test identities
   too; do not bypass or weaken them.
6. Run the app's focused tests, integration and browser scripts, type-check and
   production build. Report the exact commands and results. Official Turnstile
   dummy keys may be used only in the named disposable test project; ensure
   they cannot be used in a production build or public release.
7. Actual phones on different networks, a public HTTPS deployment and
   production configuration are separate release gates. Browser emulation or
   passing local checks is not evidence that those gates passed.

## Hosted-project prerequisite

The originally planned before-go prerequisite is partly complete: the owner
has identified a **dedicated disposable free-tier Supabase project**.
Access, anonymous Auth, private Realtime and test-only Turnstile settings
have been checked in that project. Never ask for secrets in chat.
Further hosted changes require approval limited to that project.
The owner requested a separate test project, distinct from any future live
project. Approval to test the named project does not authorize changes to a
live project.

On 2026-12-25 the Supabase dashboard showed an existing Free organization.
[Supabase billing guidance](https://supabase.com/docs/guides/platform/billing-on-supabase)
says two active free projects are allowed across organizations where the user
is an owner or administrator; paused projects do not count. Usage quotas are
organization-wide, so a separate Free organization can isolate its usage
from other apps, but does not add project slots. Supabase can restrict services
after sustained free-quota overuse; free availability is not guaranteed.
The owner must choose the organization and approve creation before any project
or organization is created. Do not pause, restore or change other projects.
The owner approved creating `yayplay-testdb` in the existing Free
organization, in Mumbai. It was created on 2026-12-25; the dashboard reported
it healthy with project reference `bvfowszswkvmiglwplrg`, on the Free plan,
with no migrations or GitHub repository connected. The creation form enabled
automatic row-level security for new tables without automatic table API
grants. The owner entered the database password privately; never capture it
in chat or source. The owner approved reviewed setup and testing in this
test project only. This is not permission to deploy or touch other projects.
The reviewed migration is applied to the test project; future SQL changes
must use a new migration.

If the project, access, required provider features or verification tools are
unavailable, stop at the relevant gate and explain what remains unverified.
Do not connect to production, change other projects, delete unrelated data,
deploy publicly or silently weaken the checks.
