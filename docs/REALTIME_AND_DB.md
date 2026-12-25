# Realtime and data

**Status:** Agreed target contract; the reviewed migration is applied only to
the approved disposable test project. Real private-channel isolation, presence
and stale-game subscription tests passed after an initial channel error. An
old, still-connected game channel did not receive the next game's private
update. A hosted browser test also covered a draw, phone refresh, last-card
call, winner and return to the lobby. Broader
authorization, scheduled cleanup and abuse-control checks remain release
gates. The build is in progress.

## Boundaries and lifecycle

Supabase Realtime Broadcast suits transient game messages: no live gameplay
database writes and no replay/history. It can drop, duplicate or delay messages;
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
3. A join function validates code, requested role, avatar color and a trimmed
   1-24-character name, binds membership to `auth.uid()`, and returns the room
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
Use free Cloudflare Turnstile through Supabase Auth and allow at most three
successful room creations per identity per ten minutes; collisions do not
count. Provider limits remain necessary because new identities can be created.
Never print session tokens or expose service credentials to browsers.

## Channels and authorization

All topics use `private: true`, and public Realtime access is disabled.
Policies authorize **both** subscribing/reading and publishing by room UUID,
current unexpired membership, role, topic and direction:

| Topic | Read/subscribe | Publish | Purpose |
| --- | --- | --- | --- |
| `room:<CODE>:<ROOM_ID>` | Host and room members | Host only | Lobby and public game snapshots |
| `room:<CODE>:<ROOM_ID>:join` | Host and room members | Host and room members | Untrusted hints and public sync requests |
| `room:<CODE>:<ROOM_ID>:in:<USER_ID>` | Host and that member | That member only | Presence, requests and player actions |
| `room:<CODE>:<ROOM_ID>:out:<USER_ID>:<GAME_ID>` | Host and that player | Host only | That player's hand and action results |

`USER_ID` is the anonymous Auth user UUID, not a name. The host obtains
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

## Post-v1 persistence (not required by v1)

Potential additions include opt-in session analytics, saved custom decks,
leaderboards and a separately designed host-refresh recovery store. No hands
or personal data should be stored for analytics by default. A future schema
could include `persistent_rooms(id, status, saved_state, expires_at)` and
`leaderboard_entries(id, room_id, display_name, score, created_at)`; this is
conceptual, **not v1 SQL or an approved migration**. Privacy, retention,
consent, authorization and data deletion require separate design and approval.

References: [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization),
[Realtime limits](https://supabase.com/docs/guides/realtime/limits),
[anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous).
