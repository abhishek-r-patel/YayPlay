# Realtime and database

## What owns which data

Supabase Postgres and Auth own durable room and identity operations. Supabase Realtime Broadcast owns transient lobby and game transport. The host browser owns live game rules and in-memory state. It is the last authority for play, while the database is the authority for room membership and reservations.

The product contract is in [PRD.md](PRD.md). Runtime components are in [ARCHITECTURE.md](ARCHITECTURE.md). Verification commands and hosting gates are in [TESTING_AND_DEPLOYMENT.md](TESTING_AND_DEPLOYMENT.md).

## Current database status

- v1-v25 and the team-wins follow-up are applied to the approved disposable `yayplay-testdb` project (verified 2027-01-02; see the [testdb workflow](TESTING_AND_DEPLOYMENT.md#beta-testdb-workflow)).
- v14 covers draws, solo Memory Match, profile linking and saved results. v15 lets a finished seat result be saved to one profile only. Hosted rollback-only SQL verified these history rules and v25 profile permissions; Google/email sign-in and signed-in browser-screen acceptance remain open.
- Any other project needs these migrations before the matching client. Settling a match in between can leave it without personal or public history.
- Running the testdb migration workflow needs owner approval.

Applied migrations are immutable. Add a new migration rather than editing an applied SQL file.

## Identity and access

The browser remembers one anonymous Supabase identity per role under `yayplay.auth.host`, `yayplay.auth.player` and `yayplay.auth.display`. `localStorage` survives tab closure; blocked storage falls back to `sessionStorage`, then memory, with a warning. An existing tab's old Supabase session moves once to that tab's role key; profile sessions are never copied. Saved player seats and host/TV hints also use device storage with a last-used time. After 24 hours without use, the sign-in and related hint/seat are cleared together when next read. Leave/end, removal and room closure clear the relevant local credentials. **Not you?** signs out locally without calling the leave function, so the old player's seat and private hand stay in the room.

Web Locks permits one running tab per role, with BroadcastChannel takeover and a fallback election when Web Locks is unavailable. Host, player and display identities remain distinct on one laptop; a second player must use another browser or a private window. A profile client stays separate. These changes need no new migration; hosted room retention still depends on v22.

A profile client is isolated from the room anonymous client. Profile auth supports Google and email code flows. A profile does not replace or inherit a room seat by nickname, local storage or avatar.

Postgres functions bind membership to `auth.uid()`. Names and client-supplied IDs are not authorization. The browser receives the public publishable/anon key. The service-role key is never shipped or logged.

### Returning on another phone

The [v23 migration](../supabase/migrations/20270115000000_yayplay_v23_seat_claims.sql), applied to testdb, adds `yay_seat_claims`. RLS is enabled and public, anonymous and authenticated callers have no direct table access. Rows and decisions are deleted with their room. Only registered anonymous identities use the player RPCs; host RPCs additionally require the room's host identity.

| RPC | Purpose |
| --- | --- |
| `yay_away_seats_v23(p_code)` | List away saved player seats, including waiting players, but not voluntary watchers, displays, the host, disqualified, removed or left seats |
| `yay_request_seat_v23(p_code, p_player_id)` | Ask for a specific existing seat |
| `yay_check_seat_claim_v23(p_claim_id)` | Read only the caller's request and approved membership |
| `yay_cancel_seat_claim_v23(p_claim_id)` | Cancel a waiting request; preserve an approval that already won the race |
| `yay_seat_requests_v23(p_room_id)` | List waiting requests for the authorized host |
| `yay_answer_seat_claim_v23(p_room_id, p_claim_id, p_allow)` | Refuse or recheck and atomically transfer a seat |
| `yay_join_room_v23(p_code, p_name, p_color, p_role, p_avatar_id)` | Join without a client recovery credential, using the authoritative room contract |

Requests move from pending to approved, refused, cancelled or expired. Three-minute expiry is enforced on access, not by a new cron job. There is one pending request per asking anonymous identity globally, three per room, and no further requests after two host refusals for that identity in that room. These are identity limits, not proof of a physical phone: clearing browser data can create a fresh identity. Host recognition is the final check. Room and seat retention remain unchanged.

Approval takes the asking identity's existing join advisory lock before the room lock, then rechecks the claim and member. It requires an open room, an eligible away seat and an asker with no membership or host removal. Locked rooms permit returning to existing seats, not new admission. Concurrent approvals, old-owner rejoining first and the asker acquiring another seat cannot produce two owners. Legacy joins mark a returning member connected while still holding the room lock; an insert guard rejects identities in another member's `recovery_lineage`.

Transfer preserves the member and existing participant/history lineage, updates its current identity and `recovered_from`, and invalidates the old recovery verifier. Existing host rebinding retains hands and scores. New RPCs return seat details, never hands or profile credentials; a stale approval is not usable after the seat moves again.

**Activation and retirement are separate.** The return flow is on unless `VITE_CODELESS_RETURN_ENABLED=false`. Before v24, v23 keeps old clients compatible and internally creates an opaque legacy verifier without returning it. On 2027-01-01 the owner confirmed all old beta/testdb tabs closed or refreshed and approved retirement there only. The [v24 migration](../supabase/migrations/20270116000000_yayplay_v24_retire_place_codes.sql) was applied in [the corrected migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53165329448). Its transaction requires `yayplay.retire_place_codes=confirmed-old-clients-retired`; it revokes old joins/recovery (including direct v2 joins), clears verifiers and keeps new v23 joins/claims and lineage. A constraint forbids old in-flight requests recreating verifiers. The confirmation setting is an operator guard, not independent evidence that devices updated. Flag-off clients are incompatible after retirement.

## Room lifecycle

1. The host generates a code with `crypto.getRandomValues` and requests an atomic Postgres reservation.
2. The database creates a room UUID and binds the host identity. A fresh code retries collisions up to ten times.
3. Join validates code, role, name, avatar and room availability. Existing membership reconnects to the same seat; a name or copied player ID cannot reclaim it.
4. Membership tracks connected state and requested role. Player and spectator limits include queued requests.
5. A dropped player keeps the seat, in the lobby and in a game, until they leave (`yay_leave_room_v22`) or the host removes them. A player who is away when a game starts becomes a waiting requester and is seated again for the next game. A player who leaves during a game is removed on the return to the lobby. Watchers and displays away for 30 minutes are cleared.
6. The host lease renews every 30 seconds and lasts 24 hours, so a room survives a locked phone or a long break. After a refresh, the host page returns to the same room and restores any match from its [saved copy](#host-save-and-restore).
7. Cleanup removes expired rooms and eligible inactive identities under bounded retention rules. Cleanup is not a host-transfer mechanism.

Rules 5 and 6 need the v22 migration. Before it, the lease is five minutes and a dropped lobby seat lasts 60 seconds.

### Staying connected

- **Weak connections.** Opening or joining a room keeps trying for 30 seconds before it shows an error.
- **Broken links.** The Realtime library repairs short breaks. After 12 seconds, or 3 seconds after a phone wakes, the phone, display or host page builds a new connection and takes the same seat, retrying up to every 30 seconds. It stops only when the room is gone, locked to newcomers or the player was removed.
- **Hidden host tab.** Browsers slow timers in a hidden tab to about once a minute. The host's timers and the Realtime heartbeat run in a web worker, which is not slowed. A locked phone still pauses everything, so the game waits until the host returns.
- **One player's fault stays theirs.** A player's broken channel is reopened without marking the room as disconnected.
- **Update numbers.** Each host session starts its lobby revision from the clock, so phones accept updates from a refreshed host page.

## Private and public Realtime topics

All topics use `private: true`. Public Realtime access is disabled. Policies authorize subscribing and publishing by room UUID, unexpired membership, role and direction.

| Topic | Read | Publish | Purpose |
| --- | --- | --- | --- |
| `room:<CODE>:<ROOM_ID>` | Host and room members | Host | Public lobby and game snapshots |
| `room:<CODE>:<ROOM_ID>:join` | Host and room members | Host and room members | Public sync hints and public sync requests |
| `room:<CODE>:<ROOM_ID>:in:<USER_ID>` | Host and that member | That member | Presence, requests and player actions |
| `room:<CODE>:<ROOM_ID>:display:<USER_ID>` | Host and that display | That display | Display presence only |
| `room:<CODE>:<ROOM_ID>:out:<USER_ID>:<GAME_ID>` | Host and that player | Host | That player's private hand and result |

`USER_ID` is an Auth UUID, not a name. The display-only flag cannot be turned into a player role. Spectators have ingress but no private hand topic.

Realtime caches policy decisions on open sockets. Leaving or changing a member row does not guarantee immediate recall of already received information. The host must stop private hands for released seats and create a different room if an unwanted visitor must be excluded.

## Event contract

Payload examples are Broadcast payloads, not the outer Supabase envelope. Use a protocol `v`, room UUID, match/game UUID and monotonic authoritative version. Objects are closed: reject unknown event kinds, invalid fields, oversized payloads and mismatched identities.

- Public snapshots contain lobby or public game state, but no hidden cards or hands.
- Private hand snapshots replace the previous hand. They include only the hand owner's playable card state and the matching game version.
- Player actions include an action ID, expected version and action payload.
- The host caches action results for the game lifetime.
- A duplicate action ID replays the cached result only when the payload is identical.
- A stale or invalid action is rejected with a reason and fresh state.
- Public sync repeats public state; private sync sends current private hands from the host.
- Streams may arrive out of order. Apply them monotonically and disable actions until required versions agree.

The host accepts the current version except for a valid open last-card call window. It uses the host clock for turn and disconnect deadlines. Player timestamps are not trusted.

## Message limits and failures

Application budgets include:

- At most 8 KiB UTF-8 per message.
- At most 2 action attempts per second per player, with a short burst of 4.
- At most 1 sync request per second per player.

These are app budgets, not provider guarantees. Supabase and Turnstile limits, payload counting and connection counts remain deployment concerns. Do not rely on client limits alone.

The host coalesces intermediate UI work but sends a matching private snapshot for every authoritative game version, except for stream actions (below). A player retries an unconfirmed action with the same action ID up to three times, then offers manual retry. Backoff and jitter remain verification targets, not a claim of unlimited delivery.

**Stream actions (drawing and building).** A game can mark a frequent action as a stream. Doodle Dash does this for its drawing batches and Shape & Guess for its sculpture. For these the host skips the database member check, the `room:action_result` reply and the lobby, standings and private messages, and sends only `game:public_state`. The artist's phone batches lines into at most 2 messages a second. Membership is still checked against the host's current member list, which refreshes every 10 seconds. A batch is not retried, so a lost one leaves a gap in the drawing until the artist draws it again. Shape & Guess sends the whole sculpture each time, so the next change repairs a lost message.

If a host refresh finds no saved copy, open the room at the lobby. Do not silently fabricate recovery. Authorization, subscription or quota failures must produce a visible error.

## Settlements and history

v9 and v14-related SQL extend match settlement to multiple game types. The settlement row is the source of official placements. The host submits match data to a reviewed database function, and the SQL returns an idempotent result for a repeated request.

Draws and solo games can settle with no winner. A team game (Bomb Defuse) settles through `yay_settle_team_match_v17`: every player is a winner or nobody is, the outcome records `teamWon`, personal history is saved and nothing is published to the Hall of Fame. Disqualified seats and walkovers do not receive public ranking eligibility.

### Personal history

At settlement, a linked profile receives a personal result for each eligible linked, non-disqualified seat. The result includes room key, game, match key, rank, winner flag and points as available in the SQL contract.

History is optional in relation to the room. If history recording raises an exception, the trigger logs a warning and does not block the room result. A match may therefore settle while history remains missing.

### Profile linking

A room seat requests a profile link with `yay_request_profile_link_v14(p_room_id)`. The request is:

- Attached to the anonymous member identity.
- Valid for five minutes.
- Single-use.
- Confirmed by a non-anonymous profile session.
- Limited to active membership and active room lifetime.

The profile confirms `yay_confirm_profile_link_v14(p_token)`. A profile may not link to a second seat in the same room. Recovery lineage is handled by seat identities so a profile can remain linked through approved seat recovery.

The room can display linking status through `yay_profile_link_status_v14(p_room_id)`. `yay_unlink_profile_v14(p_room_id)` removes the active room link. `yay_unlink_all_rooms_v14()` removes profile links across rooms on sign-out.

Sign-out must fail if unlinking fails. It must not claim that the profile is signed out and later continue future match saving.

### Publication

The database sets `yay_matches.publish` to false by default. The host's `yay_set_match_publish_v14(p_room_id, p_match_id, p_publish)` sets the active-match choice. The host checkbox is checked by default in the host UI, but the database remains the last published policy check.

Public rows require:

- Host publish enabled for the match.
- Player leaderboard opt-in active.
- At least two match players.
- No walkover.
- A settled, non-disqualified eligible seat.

Solo games and draws are saved privately but do not receive public Hall of Fame eligibility through the v14 trigger. Profile opt-out removes existing public rows connected to that profile. Public rows are read from the latest 100 qualifying rows and may show tied ranks.

Rows published before this v14 change may be fabricated or incorrect. They are not deleted or rewritten by v14. The Hall of Fame is a read projection, not an independent verification service.

## Erasure and audit

Profile erasure locks the profile row, removes public rows, personal results and the profile, and prevents concurrent settlement from re-adding history. The SQL erasure function must also be called by a non-anonymous profile session.

v14 settlement writes a minimal audit row only after the match settles. The audit stores aggregate room-created time, game ID, player count and winner type. It does not store names, hands or profile credentials. The audit table is purged after 90 days. Audit purging is not a replacement for the privacy review.

v14 revokes the old signed-in-user match-result and audit-event writes introduced by v8. Ordinary signed-in users cannot post fake wins directly. The host/settlement function remains the database boundary for match settlement.

## Retention and cleanup

Use a dedicated disposable project for testdb. Hourly cleanup should remove expired rooms and eligible anonymous identities while retaining identities referenced by any room or membership row.

An identity is deleted only after inactivity and ownership checks. The cleanup never deletes non-anonymous users or another application's data. Free-project pauses can delay jobs. A daily history cleanup, if installed, operates only on registered IDs and has a bounded execution window.

Before unscheduling a job:

1. Obtain owner approval.
2. Compare the registered job ID with the owner, database, command and schedule.
3. Unschedule only the verified ID.
4. Preserve the registry until the data and deletion behavior are reviewed.

Do not touch unrelated cron jobs or history.

## Schema milestones

- v1: base rooms and platform tables.
- v2-v3: room platform and player-seat recovery.
- v4: room avatars.
- v5: platform display pairing and moderation.
- v6: host checkpoints.
- v7: match formats.
- v8: profiles and private/public history foundation.
- v9: multi-game settlement.
- v10: party/word game allow-list.
- v11: batch-3 game allow-list expansion.
- v12: appearance update function.
- v13: appearance RPC fix.
- v14: profile linking, saved match results and result publish behavior.
- v15: each finished seat result can be saved to one profile only.
- v16: adds `sneak-peek` to the game allow-list.
- v17: team win/loss settlement for Bomb Defuse, keeps team results off the Hall of Fame and adds `bomb-defuse` to the allow-list.
- v18: adds `mini-golf-showdown` to the game allow-list.
- v19: adds `bumper-blobs` to the game allow-list.
- v20: adds `doodle-dash` to the game allow-list.
- v21: adds `shape-and-guess` to the game allow-list.
- v22: 24-hour room lease, kept player seats and an explicit leave call.
- v23: host-approved seat claims and code-free client join.
- `20270115010000` team wins follow-up: Bomb Defuse team wins no longer add to a room's win count.
- v24: guarded legacy recovery retirement, applied to testdb after the owner confirmed old clients retired.
- v25: explicit profile/history table permissions, applied after hosted verification exposed a missing profile INSERT grant.
- v26: adds `tambola` to the game-key allow-list; applied to testdb with v27.
- v27: adds `city-maharaja` to the game-key allow-list; applied to testdb with v26.

v1-v27 and the team-wins follow-up are applied to testdb. v25 grants authenticated profiles only SELECT/INSERT/UPDATE on their owner-protected profile rows and SELECT on owner-protected history, and gives guests/authenticated clients SELECT on published Hall of Fame rows. Result writes remain server-only; no row-level policy changes. The [successful migration run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53185758663) verified both v24/v25 ledger entries and rolled-back profile/history checks, including anonymous/cross-owner denial and result-write denial. Both hosted browser tests passed after retirement, including saved hands and approved browser transfer. SQL JWT fixtures are not Google/email sign-in proof. This says nothing about a live project.

The v26/v27 [beta-testdb run](https://github.com/abhishek-r-patel/YayPlay/actions/runs/53200176812) applied both allow-list migrations and verified that `tambola` and `city-maharaja` both return true.

## Host save and restore

The host saves one copy of the running match per room in `yay_checkpoints` (v6), for every game. It exists so a page refresh does not lose the match. It is not sent over Realtime.

- **What is saved.** The full game state, including private hands, plus the game key and settings, save time and the seat-to-result mapping. The [privacy page](../src/platform/pages/LegalPage.tsx) tells players this. Only functions that check the room host can reach it.
- **When.** At most about every two seconds for adapter games, and on each change for yUno. While an adapter game waits without a new move the saved time is refreshed every ten seconds, so a restore does not add the whole wait back to its timers. Writes run in order. A failed save does not interrupt play.
- **Limits.** 64 KB per copy. Doodle Dash and Shape & Guess leave the drawing out, so a resumed turn starts blank.
- **Restore.** The host page restores the match by itself after a refresh, before it announces anything, so phones stay in the game. It claims a new host generation, so an old tab can no longer save, moves every timer forward by the time the host was gone, and updates who is connected. In the lobby or on a result screen there is no saved copy, so the room opens at the lobby.
- **Clearing.** The copy is deleted after the result is saved and when the room returns to the lobby.

The sign-in and hint now survive closing a tab on the same device. A new `/host` tab asks before restoring; a refresh restores automatically. Reopening on another device or clearing browser data still cannot restore the host. Storage blocked by the browser may also lose recovery. Recent action IDs are not saved. Because the room lease is 24 hours, a copy can stay that long if the host disappears mid-game. The hosted Chromium return test verifies a saved yUno match and unchanged private hand after closing/reopening the host on the same browser. Physical-device coverage remains open.

## Open database and Realtime work

- Check signed-in history screens on the beta website with a disposable profile; the hosted SQL history/permission rules already passed.
- Test live private-channel authorization and stale subscriptions across real devices.
- Complete Google/email profile sign-in and browser erasure checks; SQL app-data erasure is verified, not provider-account deletion.
- Complete and monitor cleanup jobs without logging names, hands or credentials.
- Verify the real hosted provider limits and direct-API abuse boundary.
- Complete multi-device UAT for newer games, away-player skips and host resume.
- Each new game ID needs a migration that extends the allow-list.
- Check Doodle Dash drawing and Shape & Guess building over mobile data on real devices.