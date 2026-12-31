-- YayPlay Platform v14 — draws, solo Memory Match, profile linking and saved results.
-- Keeps applied v1-v13 migrations immutable. Draft only — do not apply without approval.

alter table public.yay_rooms
  add column if not exists created_at timestamptz not null default now();

-- Publication stays off unless the host client turns it on, so a lost call never publishes.
alter table public.yay_matches
  add column if not exists publish boolean not null default false;

-- A settled match may have no winner (draw or solo), so drop the v2 rule that required one.
do $$
declare v_name text;
begin
  select conname into v_name from pg_constraint
    where conrelid = 'public.yay_matches'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%winner_participant_id%';
  if v_name is not null then
    execute format('alter table public.yay_matches drop constraint %I', v_name);
  end if;
end;
$$;
alter table public.yay_matches
  add constraint yay_matches_winner_only_when_settled
  check (winner_participant_id is null or settled_at is not null);

create table public.yay_profile_link_requests (
  token uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '5 minutes'),
  unique (room_id, member_user_id)
);

create table public.yay_profile_links (
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  member_user_id uuid not null references auth.users(id) on delete cascade,
  profile_user_id uuid not null references public.yay_profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, member_user_id),
  unique (room_id, profile_user_id)
);

alter table public.yay_profile_link_requests enable row level security;
alter table public.yay_profile_links enable row level security;
revoke all on public.yay_profile_link_requests, public.yay_profile_links from public, anon, authenticated;

-- Every seat identity that has belonged to the same person in this room (seat recovery changes it).
create function public.yay_seat_identities_v14(p_room_id uuid, p_user_id uuid)
returns uuid[]
language sql stable security definer set search_path = public, pg_temp as $$
  select array[p_user_id] || coalesce((
    select array_agg(identity)
    from public.yay_members m,
      lateral unnest(array[m.user_id] || coalesce(m.recovery_lineage, '{}'::uuid[])) as identity
    where m.room_id = p_room_id
      and (m.user_id = p_user_id or p_user_id = any(coalesce(m.recovery_lineage, '{}'::uuid[])))
  ), '{}'::uuid[]);
$$;

-- Copies one settled seat result into the linked profile's history.
create function public.yay_record_seat_result_v14(
  p_match_id uuid,
  p_participant_id uuid,
  p_publish boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_seat public.yay_match_players;
  v_profile public.yay_profiles;
  v_user_id uuid;
  v_identities uuid[];
  v_players integer;
  v_result_id uuid;
begin
  select * into v_match from public.yay_matches where id = p_match_id and settled_at is not null;
  if not found then return; end if;
  select * into v_seat from public.yay_match_players
    where match_id = p_match_id and participant_id = p_participant_id;
  if not found or v_seat.disqualified or v_seat.placement is null then return; end if;
  select user_id into v_user_id from public.yay_room_participants where id = p_participant_id;
  v_identities := public.yay_seat_identities_v14(v_match.room_id, v_user_id);
  select p.* into v_profile
    from public.yay_profile_links l
    join public.yay_profiles p on p.user_id = l.profile_user_id
    where l.room_id = v_match.room_id and l.member_user_id = any(v_identities)
    order by l.created_at desc limit 1
    for share of p;
  if not found then return; end if;

  insert into public.yay_personal_results (
    user_id, room_key, game_id, match_key, rank, is_winner, score
  ) values (
    v_profile.user_id, v_match.room_id::text, v_match.game_id, v_match.id::text,
    v_seat.placement, v_seat.is_winner, v_seat.points
  )
  on conflict (user_id, match_key) do nothing
  returning id into v_result_id;

  select count(*) into v_players from public.yay_match_players where match_id = p_match_id;
  -- Solo games and walkovers stay private so they cannot pad public rankings.
  if v_result_id is null or not p_publish or not v_profile.leaderboard_opt_in
      or v_players < 2 or coalesce(v_match.walkover, false) then
    return;
  end if;
  insert into public.yay_public_results (
    match_key, game_id, alias, color, avatar_id, rank, is_winner, score, personal_result_id
  ) values (
    v_match.id::text, v_match.game_id, v_profile.alias, v_profile.color, v_profile.avatar_id,
    v_seat.placement, v_seat.is_winner, v_seat.points, v_result_id
  );
end;
$$;

-- Opting out of the Hall of Fame also removes what was already published.
create function public.yay_remove_opted_out_results_v14() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.yay_public_results
  where personal_result_id in (
    select id from public.yay_personal_results where user_id = new.user_id
  );
  return new;
end;
$$;

create trigger yay_profiles_remove_opted_out_results
after update of leaderboard_opt_in on public.yay_profiles
for each row when (old.leaderboard_opt_in and not new.leaderboard_opt_in)
execute function public.yay_remove_opted_out_results_v14();

-- Erasure locks the profile first so a match settling at the same moment cannot re-add rows.
create or replace function public.yay_delete_own_profile()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Non-anonymous profile session required';
  end if;

  perform 1 from public.yay_profiles where user_id = v_user_id for update;

  delete from public.yay_public_results
  where personal_result_id in (
    select id from public.yay_personal_results where user_id = v_user_id
  );
  delete from public.yay_personal_results where user_id = v_user_id;
  delete from public.yay_profiles where user_id = v_user_id;
end;
$$;

create function public.yay_record_settled_match_v14() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_seat record;
  v_room_created timestamptz;
begin
  begin
    for v_seat in select participant_id from public.yay_match_players where match_id = new.id
    loop
      perform public.yay_record_seat_result_v14(new.id, v_seat.participant_id, new.publish);
    end loop;

    select created_at into v_room_created from public.yay_rooms where id = new.room_id;
    insert into public.yay_audit_log (room_created_at, game_id, player_count, winner_type)
    values (
      v_room_created,
      new.game_id,
      (select count(*) from public.yay_match_players where match_id = new.id),
      case
        when new.winner_participant_id is null then 'none'
        when exists (
          select 1 from public.yay_personal_results r
          where r.match_key = new.id::text and r.is_winner
        ) then 'profile'
        else 'guest'
      end
    );
    -- shortcut: 90-day retention is enforced only when a match settles; schedule it if usage goes quiet.
    delete from public.yay_audit_log where recorded_at < now() - interval '90 days';
  exception when others then
    -- History is optional; it must never block the room result.
    raise warning 'yayplay history was not recorded: %', sqlerrm;
  end;
  return new;
end;
$$;

create trigger yay_matches_record_history
after update of settled_at on public.yay_matches
for each row when (old.settled_at is null and new.settled_at is not null)
execute function public.yay_record_settled_match_v14();

create function public.yay_set_match_publish_v14(p_room_id uuid, p_match_id uuid, p_publish boolean)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update public.yay_matches m set publish = coalesce(p_publish, false)
  from public.yay_rooms r
  where m.id = p_match_id and m.room_id = p_room_id and m.settled_at is null
    and r.id = m.room_id and r.host_id = auth.uid() and r.expires_at > now();
  if not found then raise exception 'Host is not authorized or the match is not active'; end if;
end;
$$;

-- Step 1 of linking: the room seat (anonymous session) asks for a single-use token.
create function public.yay_request_profile_link_v14(p_room_id uuid)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_token uuid;
begin
  if not exists (
    select 1 from public.yay_members m
    join public.yay_rooms r on r.id = m.room_id
    where m.room_id = p_room_id and m.user_id = auth.uid() and r.expires_at > now()
      and not m.display_only and not m.disqualified
  ) then
    raise exception 'Room membership is required';
  end if;
  insert into public.yay_profile_link_requests (room_id, member_user_id)
  values (p_room_id, auth.uid())
  on conflict (room_id, member_user_id) do update
    set token = gen_random_uuid(), expires_at = now() + interval '5 minutes'
  returning token into v_token;
  return v_token;
end;
$$;

-- Step 2: the signed-in profile confirms the token it was handed by the same browser.
create function public.yay_confirm_profile_link_v14(p_token uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_request public.yay_profile_link_requests;
  v_match_id uuid;
  v_participant_id uuid;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) then
    raise exception 'Non-anonymous profile session required';
  end if;
  if not exists (select 1 from public.yay_profiles where user_id = auth.uid()) then
    raise exception 'Save your profile before linking it to a room';
  end if;
  delete from public.yay_profile_link_requests r
    using public.yay_rooms room
    where r.token = p_token and r.expires_at > now()
      and room.id = r.room_id and room.expires_at > now()
    returning r.* into v_request;
  if v_request.token is null then raise exception 'This link request has expired'; end if;
  if exists (
    select 1 from public.yay_profile_links
    where room_id = v_request.room_id and profile_user_id = auth.uid()
      and member_user_id <> all(public.yay_seat_identities_v14(v_request.room_id, v_request.member_user_id))
  ) then
    raise exception 'This profile is already linked to another seat in this room';
  end if;
  delete from public.yay_profile_links
    where room_id = v_request.room_id
      and member_user_id = any(public.yay_seat_identities_v14(v_request.room_id, v_request.member_user_id));
  insert into public.yay_profile_links (room_id, member_user_id, profile_user_id)
  values (v_request.room_id, v_request.member_user_id, auth.uid());

  -- The match on screen may already be finished: keep it privately, never publish it afterwards.
  select game_id into v_match_id from public.yay_rooms
    where id = v_request.room_id and phase = 'game';
  select p.id into v_participant_id
    from public.yay_room_participants p
    join public.yay_match_players mp on mp.participant_id = p.id and mp.match_id = v_match_id
    where p.room_id = v_request.room_id
      and p.user_id = any(public.yay_seat_identities_v14(v_request.room_id, v_request.member_user_id))
    limit 1;
  if v_participant_id is not null then
    perform public.yay_record_seat_result_v14(v_match_id, v_participant_id, false);
  end if;
end;
$$;

create function public.yay_profile_link_status_v14(p_room_id uuid)
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('alias', (
    select p.alias from public.yay_profile_links l
    join public.yay_profiles p on p.user_id = l.profile_user_id
    where l.room_id = p_room_id
      and l.member_user_id = any(public.yay_seat_identities_v14(p_room_id, auth.uid()))
    limit 1
  ));
$$;

create function public.yay_unlink_profile_v14(p_room_id uuid)
returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from public.yay_profile_links
    where room_id = p_room_id
      and member_user_id = any(public.yay_seat_identities_v14(p_room_id, auth.uid()));
$$;

-- Signing out of a profile stops future saving in every room it was linked to.
create function public.yay_unlink_all_rooms_v14()
returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from public.yay_profile_links where profile_user_id = auth.uid();
$$;

-- Settlement for matches without a winner: draws, and solo Memory Match.
create function public.yay_settle_match_v14(
  p_room_id uuid,
  p_match_id uuid,
  p_game_key text,
  p_winner_participant_id uuid,
  p_placements jsonb,
  p_fingerprint text,
  p_walkover boolean,
  p_match_format text default 'standard'
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_outcome jsonb;
  v_count integer;
begin
  perform public.yay_set_v2_write();
  if p_winner_participant_id is not null or coalesce(p_walkover, true)
      or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
      or coalesce(jsonb_typeof(p_placements), '') <> 'array'
      or not public.yay_allow_game_key(coalesce(p_game_key, '')) then
    raise exception 'Invalid result';
  end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and contract_version in (2, 4) for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  select * into v_match from public.yay_matches
    where id = p_match_id and room_id = p_room_id for update;
  if not found or v_match.game_id <> p_game_key then raise exception 'Match not found'; end if;
  v_outcome := jsonb_build_object(
    'gameKey', p_game_key,
    'winnerId', null,
    'placements', p_placements,
    'walkover', false,
    'matchFormat', p_match_format
  );
  if v_match.settled_at is not null then
    if v_match.fingerprint = p_fingerprint and v_match.outcome = v_outcome then
      return v_outcome;
    end if;
    raise exception 'This match was already settled differently';
  end if;
  if not exists (
    select 1 from public.yay_rooms where id = p_room_id and phase = 'game' and game_id = p_match_id
  ) then raise exception 'The match is no longer active'; end if;
  select count(*) into v_count from public.yay_match_players where match_id = p_match_id;
  if jsonb_array_length(p_placements) <> v_count
      or (select count(distinct e->>'participantId') from jsonb_array_elements(p_placements) e) <> v_count
      or exists (
        select 1 from jsonb_array_elements(p_placements) e
        where jsonb_typeof(e) <> 'object'
          or coalesce(jsonb_typeof(e->'disqualified'), '') <> 'boolean'
          or coalesce(jsonb_typeof(e->'points'), '') <> 'number'
          or not exists (
            select 1 from public.yay_match_players
            where match_id = p_match_id and participant_id::text = e->>'participantId'
          )
          or case when (e->>'disqualified') = 'true'
               then coalesce(jsonb_typeof(e->'placement'), '') <> 'null'
               else coalesce(jsonb_typeof(e->'placement'), '') <> 'number'
                 or (e->>'placement')::integer not between 1 and v_count
             end
          or (e->>'points')::integer < 0
      ) then
    raise exception 'Invalid player placement';
  end if;
  -- A draw needs at least two players sharing first place; solo play has no one to beat.
  if not (v_count = 1 and p_game_key = 'memory-match') and (
      select count(*) from jsonb_array_elements(p_placements) e
      where (e->>'disqualified') = 'false' and (e->>'placement')::integer = 1
    ) < 2 then
    raise exception 'A draw needs at least two players in first place';
  end if;
  update public.yay_match_players mp set
    placement = (entry->>'placement')::integer,
    is_winner = false,
    disqualified = (entry->>'disqualified')::boolean,
    points = (entry->>'points')::integer
    from jsonb_array_elements(p_placements) entry
    where mp.match_id = p_match_id
      and mp.participant_id::text = entry->>'participantId';
  update public.yay_matches set
    fingerprint = p_fingerprint,
    outcome = v_outcome,
    walkover = false,
    settled_at = now()
    where id = p_match_id;
  return v_outcome;
end;
$$;

-- Same as v4, except Memory Match may start with one player.
create or replace function public.yay_start_game_v4(p_room_id uuid, p_game_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match_id uuid := gen_random_uuid();
  v_participant public.yay_room_participants;
  v_roster jsonb := '[]'::jsonb;
  v_player public.yay_members;
  v_minimum integer := case when p_game_id = 'memory-match' then 1 else 2 end;
begin
  perform public.yay_set_v4_write();
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and phase = 'lobby' and contract_version = 4 for update;
  if not found then raise exception 'Host is not authorized or the room is not in the lobby'; end if;
  if p_game_id is null or p_game_id = '' or char_length(p_game_id) > 64 then
    raise exception 'Invalid game';
  end if;
  perform public.yay_reconcile_members(p_room_id);
  if (select count(*) from public.yay_members
      where room_id = p_room_id and role = 'player' and connected
        and not display_only and not disqualified) < v_minimum then
    raise exception 'Not enough connected players to start this game';
  end if;
  update public.yay_rooms set phase = 'game', game_id = v_match_id where id = p_room_id;
  insert into public.yay_matches(id, room_id, game_id) values (v_match_id, p_room_id, p_game_id);
  for v_player in
    select * from public.yay_members
    where room_id = p_room_id and role = 'player' and connected
      and not display_only and not disqualified
    order by user_id
  loop
    select * into v_participant from public.yay_room_participants
      where room_id = p_room_id and (
        user_id = v_player.user_id
        or user_id = any(coalesce(v_player.recovery_lineage, '{}'::uuid[]))
      )
      order by case when user_id = v_player.user_id then 0 else 1 end
      limit 1 for update;
    if found then
      update public.yay_room_participants
        set user_id = v_player.user_id, name = v_player.name, color = v_player.color,
            avatar_id = v_player.avatar_id
        where id = v_participant.id returning * into v_participant;
    else
      insert into public.yay_room_participants(room_id, user_id, name, color, avatar_id)
        values (p_room_id, v_player.user_id, v_player.name, v_player.color, v_player.avatar_id)
        returning * into v_participant;
    end if;
    insert into public.yay_match_players(match_id, participant_id, name, color, avatar_id)
      values (v_match_id, v_participant.id, v_player.name, v_player.color, v_player.avatar_id);
    v_roster := v_roster || jsonb_build_object(
      'userId', v_player.user_id,
      'participantId', v_participant.id,
      'avatarId', v_player.avatar_id
    );
  end loop;
  return jsonb_build_object('gameId', v_match_id, 'roster', v_roster);
end;
$$;

-- v8 let any signed-in browser write its own "wins" (and audit rows) directly. Only the
-- settlement trigger above may record results from now on.
revoke all on function
  public.yay_record_match_result(text, text, text, integer, boolean, integer, integer, boolean),
  public.yay_record_audit_event(timestamptz, text, integer, text)
from public, anon, authenticated;
drop policy if exists "yay_personal_results_owner_update_delete" on public.yay_personal_results;
revoke insert, update, delete on public.yay_personal_results from anon, authenticated;

revoke all on function
  public.yay_seat_identities_v14(uuid, uuid),
  public.yay_record_seat_result_v14(uuid, uuid, boolean),
  public.yay_record_settled_match_v14(),
  public.yay_remove_opted_out_results_v14(),
  public.yay_set_match_publish_v14(uuid, uuid, boolean),
  public.yay_request_profile_link_v14(uuid),
  public.yay_confirm_profile_link_v14(uuid),
  public.yay_profile_link_status_v14(uuid),
  public.yay_unlink_profile_v14(uuid),
  public.yay_unlink_all_rooms_v14(),
  public.yay_settle_match_v14(uuid, uuid, text, uuid, jsonb, text, boolean, text)
from public, anon, authenticated;

grant execute on function
  public.yay_set_match_publish_v14(uuid, uuid, boolean),
  public.yay_request_profile_link_v14(uuid),
  public.yay_confirm_profile_link_v14(uuid),
  public.yay_profile_link_status_v14(uuid),
  public.yay_unlink_profile_v14(uuid),
  public.yay_unlink_all_rooms_v14(),
  public.yay_settle_match_v14(uuid, uuid, text, uuid, jsonb, text, boolean, text)
to authenticated;
