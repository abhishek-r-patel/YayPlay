# Realtime and data

**Status:** Agreed target contract; the v2/v3 migrations are applied to
the approved disposable test project. Real private-channel isolation, presence
and stale-game subscription tests passed after an initial channel error. An
old, still-connected game channel did not receive the next game's private
update. A hosted browser test also covered a draw, phone refresh, last-card
call, winner and return to the lobby. Broader
authorization, scheduled cleanup and abuse-control checks remain release
gates. Host/player Realtime completed a hosted round; separate display and
physical-device coverage remain open.

## Approved hybrid target (partly implemented locally)

Use private Realtime for live actions and public/private state updates. Add
database persistence for completed results/history and recovery checkpoints,
so the product can provide durable outcomes and recovery
behavior without polling the database for every live update. The current app
does not persist game state, hands or results, and a host refresh still loses
the live game.

The applied v2/v3 migrations implement temporary room results and player-seat recovery.
The v4 avatar migration is applied to the disposable project; it adds only
validated owner-avatar IDs to room membership, participants and frozen match
rows. Host-save checkpoints, profiles and history remain unbuilt. Review the
[Phase 2 data contract](#phase-2-data-contract), privacy, access, retention,
free-tier usage and each new migration first. This direction does not approve
hosted schema changes or data operations.

## Device roles

Hosting is not tied to a TV: the host may use a phone, tablet, laptop or TV.
A TV or laptop may show the shared public dashboard, and the host is intended
to participate as a player from the same device. The local v2 platform
implements both goals. The supporting migration is applied to the disposable
test database. The host/player flow passed a hosted round; separate display
and broader physical-device authorization remain unverified. `/host` owns the authoritative
session, while `/join` creates a separate participant session.

The optional host seat is bound to `auth.uid()` during room creation or an
explicit lobby operation. The client never supplies a host player ID. A
separate read-only dashboard uses a display-only membership and cannot become
a player. Keep authorization based on server membership and private channel
policies, not device type or possession of a room code.

### Dashboard boundary

The local `/display` flow initializes a room session only after explicit
connection. It counts one authenticated display toward
the spectator limit, with server-enforced display-only membership. Admission
must be safe to repeat for the same display and room without consuming another
slot. A failed connection must not fall back to a player or normal spectator.
Only presence and public-state sync are needed from the display. No private
hand, seat request, game action, host control or new public channel. Recheck
membership and room identity on reconnect; never resume by code alone.

**Planned v5 additions (reverse-QR pairing & moderation):**
- `public.yay_display_pairings`: short-lived (5-min TTL) pending pairing code
  created by an anonymous TV/display at `/display`. The host approves it from
  `/host` (`yay_approve_display_pairing_v5`), atomically inserting the display
  as `display_only = true`. The display polls `yay_check_display_pairing_v5`
  only while pending.
- `yay_rooms.locked` + `yay_set_room_lock_v5(p_room_id, p_locked)`: blocks new
  non-existing members while allowing existing members and recovery-code
  reclaims.
- `yay_kick_member_v5(p_room_id, p_member_id)`: host-only removal with a
  short-lived room-scoped kick fence. Because Realtime caches authorization on
  open sockets, the host stops sending private hands immediately and the
  removed client disconnects on notice; **Lock room** + **End room / new code**
  remains the hard boundary.

## Boundaries and lifecycle

In the current implementation, Supabase Realtime Broadcast carries transient
game messages: there are no live gameplay database writes and no replay or
history. It can drop, duplicate or delay messages;
the host keeps the game in memory and sends full snapshots. Postgres/Auth are
still used for anonymous identities, atomic room-code reservations and
server-managed membership. Creation, joining, leaving, cleanup and identity
maintenance can write; card actions and snapshots do not.

1. Each browser tab establishes an anonymous Supabase Auth session and persists
   it in `sessionStorage`. This is not a user-facing login. A lost session
   cannot reclaim its old seat; an identity shared by multiple tabs is one seat.
2. The browser generates a code with `crypto.getRandomValues`; an authenticated
   server function atomically reserves it with a room UUID and host identity.
   Retry a unique conflict with a fresh code up to ten times, then show an
   error. Enforce uniqueness in Postgres, independently of scheduled cleanup.
3. A join function validates code, requested role, avatar color, one of 49
   validated avatar IDs and a trimmed 1-24-character name, binds membership to
   `auth.uid()`, and returns the room
   UUID and identity. Reject invalid, expired or full rooms explicitly.
   Existing membership reconnects to its own seat, never by name or claimed ID.
4. The database owns membership, queue and lobby/game phase; the trusted host
   verifies membership and observes connectivity. Admit up to ten players and
   20 spectators, including queued players. A player request during a game or
   in a full lobby waits as a spectator. Spectators can request or withdraw a
   seat. Keep connected players, then promote queued connected people in
   request order. A disconnected requester keeps their place for 60 seconds
   without blocking connected people behind them.
5. Hold disconnected lobby or spectator places for 60 seconds. A game player
   retains their seat and hand for the current game; release disconnected
   game-player seats when returning to the lobby. Join notices are untrusted
   hints: refresh server membership and bind a sender to their ingress topic.
6. The host renews a five-minute lease every 30 seconds. Enforce expiry before
   cleanup, and treat renewals and room-phase changes as room-lifecycle writes,
   not game-state writes. A host refresh ends the in-memory game and starts a
   new room. A temporary interruption can recover only while the host page,
   its in-memory state and the lease remain alive.

Anonymous users exist in Supabase Auth and need abuse protection and cleanup.
Future main/live and normal local flows use free Cloudflare Turnstile through
Supabase Auth. The approved disposable beta/testdb flow may instead use the
server-side Vercel password gate and disable Turnstile for that project only.
This is not a backend identity token: direct Supabase callers bypass the
website gate. Keep at most three successful room creations per identity per
ten minutes; collisions do not count. Provider limits remain necessary because
new identities can be created. Never print session tokens or expose service
credentials to browsers.

## Channels and authorization

All topics use `private: true`, and public Realtime access is disabled.
Policies authorize **both** subscribing/reading and publishing by room UUID,
current unexpired membership, role, topic and direction:

**Implemented and deployed to beta:** yUno's rules upgrade adds a
private challenge reveal to the eligible challenger's existing authorized
output, never the public topic or the challenged player's topic. The v3
applied v3 migration stores only a bcrypt recovery verifier, atomically rebinds the seat,
rotates the one-time code, fences the old identity and limits attempts. It does
not recover the host or establish a permanent account. See
[P01A](IMPLEMENTATION_PLAN.md#p01a). A hosted round passed; recovery and
challenge-isolation device cases remain separately unverified.

| Topic | Read/subscribe | Publish | Purpose |
| --- | --- | --- | --- |
| `room:<CODE>:<ROOM_ID>` | Host and room members | Host only | Lobby and public game snapshots |
| `room:<CODE>:<ROOM_ID>:join` | Host and room members | Host and room members | Untrusted hints and public sync requests |
| `room:<CODE>:<ROOM_ID>:in:<USER_ID>` | Host and that ordinary member | That member only | Presence, requests and player actions |
| `room:<CODE>:<ROOM_ID>:display:<USER_ID>` | Host and that display | That display only | Presence; no player actions |
| `room:<CODE>:<ROOM_ID>:out:<USER_ID>:<GAME_ID>` | Host and that player | Host only | That player's hand and action results |

`USER_ID` is the anonymous Auth user UUID, not a name. A display cannot use
the normal ingress or private hand topic, and its server-set `display_only`
flag cannot be converted to a player. The host obtains
authorized membership from the server, never from a hint. Spectators have
their own ingress topic but no private hand topic, and the host rejects
spectator gameplay actions.

Realtime caches authorization while connected: changing a row does not
instantly evict an existing subscriber. A host must stop publishing hands to
released members. A unique room UUID in every topic isolates reused codes;
a game UUID in outbound topics isolates later games. Verify actual behavior
with stale subscriptions before release. Leaving is not an instant kick or
ban, and previously received information cannot be recalled. To exclude an
unwanted visitor who knows the code, stop the old room and create a new one
with a new code. Do not put credentials in topic names.

Supabase's channel `SELECT`/`INSERT` policies control receipt/send, not
individual event names. Validate every event and bind its actor to the
authorized ingress topic; reject unexpected events on any topic. For concurrent
sessions using the same anonymous identity, treat them as the same seat.

## Event contract

All examples below are **Broadcast payloads**, not the outer Supabase envelope.
`v` is protocol version; UUIDs are illustrative. `roomId` is the reservation
UUID. IDs are strings; timestamps are Unix milliseconds. All objects are closed:
reject unknown event kinds, invalid fields, oversized data and mismatched room
or identity. The authenticated channel, not `playerId` in a payload, establishes
the sender. `version` increases on every authoritative state change. Full
snapshots may skip versions; discard older snapshots. A host serializes actions
and caches action results by `actionId` for the lifetime of the game.

```ts
type Id = string;
type Color = 'red' | 'yellow' | 'green' | 'blue';
type Card =
  | { id: Id; color: Color; kind: 'number'; value: 0|1|2|3|4|5|6|7|8|9 }
  | { id: Id; color: Color; kind: 'skip' | 'reverse' | 'draw2' }
  | { id: Id; color: null; kind: 'wild' | 'wild4' };
type Base = { v: 1; roomId: Id };
type Member = {
  id: Id; name: string; color: string;
  role: 'player' | 'spectator'; requestedRole: 'player' | 'spectator';
  connected: boolean;
};
type PublicGame = {
  gameId: Id; version: number; phase: 'turn' | 'call' | 'finished';
  current: number; direction: 1 | -1;
  activeColor: Color; topCard: Card; drawCount: number;
  players: Array<{ id: Id; name: string; color: string; connected: boolean }>;
  counts: Record<Id, number>;
  winnerId: Id | null; callPlayerId: Id | null;
  callDeadline: number | null; disconnectDeadline: number | null;
  turnDeadline: number | null; turnDurationMs: number | null;
};
type LobbyState = Base & {
  event: 'room:lobby_state'; revision: number; gameId: Id | null; members: Member[];
};
type GamePublicState = Base & {
  event: 'game:public_state'; state: PublicGame;
};
type PrivateHand = Base & {
  event: 'game:private_hand'; gameId: Id; version: number;
  playerId: Id; cards: Array<[id: Id, code: string, playable: boolean]>;
};
type Action =
  | { type: 'PLAY_CARD'; cardId: Id; color?: Color }
  | { type: 'DRAW_CARD' }
  | { type: 'CALL_LAST_CARD' };
type GameAction = Base & {
  event: 'game:action'; gameId: Id; actionId: Id;
  expectedVersion: number; action: Action;
};
type SyncRequest = Base & { event: 'room:sync_request' };
type ActionResult = Base & {
  event: 'room:action_result'; gameId: Id; actionId: Id;
  status: 'accepted' | 'rejected'; version: number;
  reason: string | null;
};
```

Public snapshots never contain hidden cards. Private hand snapshots are complete
replacements, tagged with the same game and authoritative version, including
the owner's playable card IDs. The implemented compact codec represents each
card as `[id, code, playable]`: colored cards use `r`, `b`, `g` or `y` plus a
digit, `s` (skip), `r` (reverse) or `d` (draw two); wild and wild draw four
use `w` and `f`. The codec and its 8 KiB worst-case test exist. The host and
phone orchestration has passed a simulated room test, not a real Supabase
integration test. Wild color is chosen before submitting a play; drawing
immediately ends the turn. For a changed game state, the host sends a hand
snapshot at the matching version to every player, even when the hand is
unchanged. A public-only sync can repeat the existing game version without
retransmitting private hands. Each player may retain an older hand
only while visibly syncing. A host resends current public and private snapshots
after a player `room:sync_request` or reconnect. A spectator requests public
sync on the join topic; treat this as an untrusted hint and broadcast only
public state in response. Snapshots on separate channels can arrive out of
order: apply each stream monotonically, disable actions while required versions
disagree, then request sync. Public sync includes both lobby membership and the
latest game snapshot, so a new spectator can resolve player names. The lobby's
`gameId` announces a game; no separate `game:start` message is required.

The host accepts only the current expected version, except a valid last-card
call can be checked against its still-open call window. Duplicate `actionId`s
return the cached result without repeating an effect; a retry must reuse its
ID and payload, and reuse with different payload is rejected. A stale/invalid
action is rejected with a reason and a fresh
snapshot; clients never invent a successful result. Timeouts use the host's
clock. Broadcast is not an authenticated timestamp from a player.

### Payload examples

Illustrative IDs are shortened for readability; production IDs are UUIDs.
Each object is one message; examples use room `r1`.

```json
{"v":1,"roomId":"r1","event":"room:lobby_state","revision":1,"gameId":"g1","members":[{"id":"p1","name":"Alex","color":"#b71c1c","role":"player","requestedRole":"player","connected":true}]}
{"v":1,"roomId":"r1","event":"game:public_state","state":{"gameId":"g1","version":3,"phase":"turn","current":1,"direction":1,"activeColor":"red","topCard":{"id":"c2","color":"red","kind":"number","value":5},"drawCount":93,"players":[{"id":"p1","name":"Alex","color":"#b71c1c","connected":true},{"id":"p2","name":"Sam","color":"#0d47a1","connected":true}],"counts":{"p1":6,"p2":7},"winnerId":null,"callPlayerId":null,"callDeadline":null,"disconnectDeadline":null,"turnDeadline":null,"turnDurationMs":null}}
{"v":1,"roomId":"r1","event":"game:private_hand","gameId":"g1","version":3,"playerId":"p1","cards":[["c3","b5",false],["c4","w",false]]}
{"v":1,"roomId":"r1","event":"game:action","gameId":"g1","actionId":"a1","expectedVersion":2,"action":{"type":"PLAY_CARD","cardId":"c2"}}
{"v":1,"roomId":"r1","event":"game:action","gameId":"g1","actionId":"a2","expectedVersion":3,"action":{"type":"DRAW_CARD"}}
{"v":1,"roomId":"r1","event":"game:action","gameId":"g1","actionId":"a4","expectedVersion":4,"action":{"type":"CALL_LAST_CARD"}}
{"v":1,"roomId":"r1","event":"game:action","gameId":"g1","actionId":"a5","expectedVersion":5,"action":{"type":"PLAY_CARD","cardId":"c4","color":"blue"}}
{"v":1,"roomId":"r1","event":"room:sync_request"}
{"v":1,"roomId":"r1","event":"room:action_result","gameId":"g1","actionId":"a1","status":"accepted","version":3,"reason":null}
```

Examples illustrate individual shapes, not a complete consistent game trace:
the shortened hand is not the six-card hand in the public example.
Sync requests on the join channel are untrusted hints; the server membership
record determines admission. Only the host publishes lobby, public state, hand
and result. A member can send a
game action or private-sync request only to their own ingress channel;
spectators can request public sync on the join topic but cannot perform game
actions.

## Limits and failure handling

- App design budgets: at most 8 KiB UTF-8 per message, 2 action attempts per
  second per player with burst 4, and 1 sync request per second per player.
  Host validates and rejects excess; function-level/IP limits protect admission.
  These are app budgets, not a guarantee against malicious traffic that
  bypasses a client limiter. Provider-level limits and monitoring are required.
- Coalesce intermediate updates, but send a matching hand snapshot to every
  player for each published game version. Watch total messages, channel joins and concurrent connections
  for the selected Supabase plan. Confirm current provider limits and payload
  counting at deployment; do not equate app limits with provider guarantees.
- Surface authorization, quota, network and subscription failures. Request
  fresh snapshots on reconnect. The phone retries unconfirmed actions with the
  same action ID up to three times, then offers a manual retry; bounded
  backoff with jitter remains a target to verify, not a completed guarantee.
  If the host's page is gone, explain that the game is lost, not recoverable.
- Test that a worst-case private hand fits the 8 KiB budget; use a compact
  representation or bounded reassembly if required. The free project's limits
  are shared across rooms; reaching one must not trigger a paid upgrade.

## Retention and operations

Use a dedicated YayPlay project. While it runs, perform bounded cleanup of
expired room records and names approximately hourly. Delete only identifiable
YayPlay anonymous identities after 30 days of inactivity, excluding active
rooms; never delete non-anonymous users or another app's data. Handle
partially registered identities safely, and stop if ownership cannot be
established. Free-project pauses can delay cleanup.

The cleanup function also retains an identity while *any* room or membership
record still refers to it, even an expired one. This delays deletion
when a room is locked or awaits a later bounded cleanup pass, rather than
risking deletion during a lease renewal. A follow-up review found no remaining
blocking SQL issue. Local locked-room and admission races passed, as did a
hosted synthetic cleanup test that rolled back; broader concurrency remains
to be verified.

The approved test project has an hourly cleanup job running under a restricted
`NOLOGIN` role and a separate daily history job. The latter deletes only
history older than seven days for the two IDs in the private
`public.yay_cleanup_jobs` registry. The jobs are unnamed to avoid replacing an
existing named job. Each has a 30-second execution limit. Synthetic local and
hosted rollback tests passed, and the first hourly scheduled run succeeded.
The first daily history run and ongoing monitoring still need verification.
In the approved test project's SQL editor, this read-only query shows the
latest status without displaying player data:

```sql
select y.kind, j.active, d.status, d.start_time, d.end_time
from public.yay_cleanup_jobs y
join cron.job j on j.jobid = y.job_id
left join lateral (
  select status, start_time, end_time
  from cron.job_run_details
  where jobid = y.job_id
  order by start_time desc
  limit 1
) d on true
order by y.kind;
```

An empty status means the job has not run yet. Investigate inactive jobs or
failed runs without logging player data. Free-project pauses delay execution.

To undo the schedule, first obtain owner approval. Compare each registered ID
with its actual owner, database, schedule and command; stop on any mismatch.
Unschedule only the verified IDs with `cron.unschedule`. Preserve the registry
until those jobs' history is dealt with, and obtain approval before removing
history, the runner role or the registry. Never touch another job's history.
Unscheduling cannot restore data already deleted. The applied migration remains
recorded; a future reinstallation needs a reviewed new migration.

Before any hosted change, identify the disposable project and obtain owner
approval. Monitor free-tier usage, lease renewal, authorization errors and
cleanup outcomes without logging names, hands, tokens or secrets. Suspected
policy failures are a release blocker; do not work around them by enabling
public Realtime access.

## Phase 2 data contract

**Proposal, not live schema.** Use reviewed database functions with explicit
grants, row-level access controls and no direct client table writes. Separate
room data, private profile data and public projections. Proposed new tables:

| Slice | Data and access | Lifetime |
| --- | --- | --- |
| R | The applied v2/v3 schema uses `yay_room_participants`, `yay_matches` and `yay_match_players` for stable room-scoped participants, frozen rosters, cumulative points, tied placements, DQ and walkover metadata. Recovered identities reuse the same participant row. Host submits; verified room members and host read standings. | Deny at close/expiry even before cleanup. Delete with room. |
| H | `yay_checkpoints`: one versioned, private game save per active room, readable and writable only by its original host. | Remove on finish, abort or closure; inaccessible at expiry, purge with room. |
| P | `yay_profiles`: private mapping from permanent Auth identity to profile, chosen public alias/color and ranking preference. `yay_profile_links`: temporary confirmed room association. | Profiles persist across sessions. Pending links expire after five minutes or room end, whichever comes first; confirmed links end with room or unlink. |
| P | `yay_personal_results`: own game, outcome, rank, points, DQ/walkover status and time; only owning profile can view or delete. | Until player deletion; no room foreign key that would erase history. |
| F | `yay_public_matches`: immutable published placements with match-specific aliases, game and time. No guest records or profile links in the public response. | Indefinite; app owner only may remove via reviewed operation. |
| F | `yay_ranked_wins`: one eligible win per completed match, related privately to its personal result and publication. | Delete with personal result, publication removal or ranking withdrawal. Never rebuild from old public pages. |

Keep raw Auth IDs in restricted identity/membership mappings, not permanent
result rows. Use stable room-scoped participant keys for results with a
private mapping to the verified session that survives seat changes until
room cleanup. Never authorize by nickname, avatar, local storage or room
code. The local P01A seat-recovery credential has its own
reviewed verification and identity-rebinding controls.
The browser-local theme is presentation-only and is never sent as a room
identity, membership claim or authorization input.
No emails, credentials, hands or join information in result responses or
logs. A public read returns only the approved fields, never internal keys.

### Room settlement and publication

1. Fix publication (default off) at new room creation. Return just the policy
   for a verified pre-join code check, not a roster. Bind admission to the
   checked room and policy; on code reuse or changed notice show it again.
   Existing rooms remain private. Inform a playing host and anyone linking
   a profile before participation. Do not publish email or provider names.
2. Start locks the room and freezes the playing roster, match ID, profile
   eligibility and ranking consent version. Only pre-linked players can
   appear on a public match. Do not allow one profile to represent multiple
   seats in a match. Guests and profiles share room standings, with one win
   for each completed yUno game and ties by equal totals.
3. Under the same room lock verify original host, live lease, current
   match and roster. Validate game-specific scores and placements, DQ and
   walkover status; do not derive yUno placements solely from cards left.
   Enforce one winner and no duplicate/missing rows. The host is trusted
   for game events, not the source of profile IDs or consent. In one
   transaction settle the room, private copies, eligible public rows and
   ranked win, then discard the checkpoint. No result on early end.
   Enforce one settlement per match and return its outcome on identical
   retries, including an unchanged retry after the room returns to the lobby.
   Never replay inserts.
4. Publish only the frozen profile rows in opted-in rooms, preserving
   placements, no guest data, no guest-only match. Ranked wins additionally
   require unchanged active opt-in at finish and exclude yUno walkovers.
   Group by profile, overall and
   per title; equal wins share rank. Use the chosen alias, not a provider
   identity. No opt-in backfill. Serialize deletion and withdrawal against
   settlement. Remove contributions atomically, invalidate old consent on
   withdrawal, and recompute totals from remaining wins. Public snapshots
   are independent of personal deletion. Review retention for family play.

### Private linking and imports

The room client remains anonymous. The profile client authenticates separately
using Google or an email code. A database function binds a short-lived,
single-use link request to the calling anonymous room participant. The verified
profile session confirms it and the original room session explicitly accepts
the intended profile. Revalidate both sides, room lifetime and uniqueness
before binding. Never copy credentials between clients, send them in URLs
or allow the host to assign profiles. Keep the live hand channel unchanged.
Cancel, sign-out or expiration invalidates unconfirmed requests. Sign-out
detaches future saving; explain any already-started publication before exit.

Allow a linked participant to select their own completed room records and
the in-progress match for private saving. For a race with settlement, lock
and either mark the pending save or import the finished result once. Require
active membership and original participation. Do not claim by a new seat or
after expiry. Mark claims on temporary room results so retries, relinking,
account switches or personal deletion cannot duplicate or reclaim a result.
On denial retain gameplay and display a reason. Keep private history free
of other participants' details. Scope cleanup to temporary data only.

### Host save and restore

- Store schema version, room/match IDs, host generation, game and lobby
  versions, settings, ordered roster, all hands and ordered piles, current
  turn, direction, color, phase, pending effect/caller, remaining turn,
  call and disconnect durations, and processed action IDs with request
  fingerprints and outcomes. Do not send this record over Realtime.
- Stage changes from the last committed state. Check owner, lease, generation,
  expected version and match before committing. Never announce acceptance
  before commit. On timeout stop input, reconcile the saved version and
  retry the same operation if absent. Do not deal again or run clocks against
  unconfirmed state. Measure writes, save size and action receipt growth
  for long games before rollout. Hold release if free limits cannot support it.
- On host refresh, check the same tab's anonymous identity and unexpired
  room before new-room creation. Validate schema, deck integrity, roster,
  effects and versions. Claim a new host generation atomically so stale
  tabs cannot save, renew or close the room. Cached channel access does not
  instantly cease: bind snapshots to the confirmed generation. Re-establish
  subscriptions; clients ignore older generations and wait for fresh matching
  public and private versions. No new hand to released seats.
- Show paused state; on explicit Resume rebuild deadlines from saved durations,
  reconcile actual presence, resume lease renewal and send fresh snapshots.
  Do not extend the lease just by opening the recovery prompt. A finished
  game restores its podium from R, not a playable save. A missing, corrupt,
  incompatible or expired active save is never silently replaced. Offer a
  safe exit, or Retry for a transient failure.

References: [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization),
[Realtime limits](https://supabase.com/docs/guides/realtime/limits),
[anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous).
