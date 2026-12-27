create extension if not exists pgcrypto with schema extensions;

alter table public.yay_members
  add column recovery_verifier text,
  add column recovered_from uuid references auth.users(id) on delete set null,
  add column recovery_lineage uuid[] not null default '{}',
  add column disqualified boolean not null default false,
  add constraint yay_members_disqualified_check check (
    not disqualified or (role = 'player' and requested_role = 'player')
  );

alter table public.yay_matches
  add column walkover boolean not null default false;

alter table public.yay_match_players
  add column disqualified boolean not null default false,
  add column points integer not null default 0 check (points >= 0);

create table public.yay_recovery_attempts (
  room_id uuid primary key references public.yay_rooms(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  attempts smallint not null default 0 check (attempts between 0 and 5)
);

alter table public.yay_recovery_attempts enable row level security;
revoke all on public.yay_recovery_attempts from public, anon, authenticated;

create function public.yay_join_room_v3(
  p_code text,
  p_name text,
  p_color text,
  p_role text,
  p_recovery_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp, extensions as $$
declare
  v_result jsonb;
  v_member public.yay_members;
begin
  if p_recovery_code is null or p_recovery_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$' then
    raise exception 'Invalid recovery code';
  end if;
  v_result := public.yay_join_room_v2(p_code, p_name, p_color, p_role);
  select * into v_member from public.yay_members
    where room_id = (v_result->>'id')::uuid and user_id = auth.uid() for update;
  if not found then raise exception 'Member not found'; end if;
  if v_member.disqualified then raise exception 'This seat is disqualified for the match'; end if;
  if v_member.recovery_verifier is null or
      extensions.crypt(p_recovery_code, v_member.recovery_verifier) <> v_member.recovery_verifier then
    update public.yay_members
      set recovery_verifier = extensions.crypt(p_recovery_code, extensions.gen_salt('bf', 10)),
          recovered_from = null
      where room_id = (v_result->>'id')::uuid and user_id = auth.uid();
  end if;
  return v_result || jsonb_build_object('recoveryCode', p_recovery_code);
end;
$$;

create function public.yay_recover_player_v3(
  p_code text,
  p_recovery_code text,
  p_new_recovery_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp, extensions as $$
declare
  v_room public.yay_rooms;
  v_member public.yay_members;
  v_attempt public.yay_recovery_attempts;
  v_old_user uuid;
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or p_recovery_code is null or p_recovery_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'
      or p_new_recovery_code is null
      or p_new_recovery_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'
      or p_new_recovery_code = p_recovery_code then
    raise exception 'Enter valid room and recovery codes';
  end if;
  select * into v_room from public.yay_rooms
    where code = p_code and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.host_id = auth.uid() then raise exception 'The host cannot claim a player seat with a recovery code'; end if;
  if exists (
    select 1 from public.yay_members
    where room_id = v_room.id and user_id = auth.uid()
  ) then raise exception 'This session already has a seat in the room'; end if;
  insert into public.yay_recovery_attempts(room_id)
    values (v_room.id)
    on conflict (room_id) do nothing;
  select * into v_attempt from public.yay_recovery_attempts
    where room_id = v_room.id for update;
  if v_attempt.window_started_at <= now() - interval '10 minutes' then
    update public.yay_recovery_attempts
      set window_started_at = now(), attempts = 0
      where room_id = v_room.id
      returning * into v_attempt;
  end if;
  if v_attempt.attempts >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'Too many recovery attempts. Try again later.');
  end if;
  select * into v_member from public.yay_members
    where room_id = v_room.id
      and recovery_verifier is not null
      and not disqualified
      and extensions.crypt(p_recovery_code, recovery_verifier) = recovery_verifier
    for update;
  if not found then
    update public.yay_recovery_attempts set attempts = attempts + 1
      where room_id = v_room.id;
    return jsonb_build_object('ok', false, 'reason', 'The room or recovery code is not valid');
  end if;
  perform public.yay_set_v2_write();
  v_old_user := v_member.user_id;
  update public.yay_members
    set user_id = auth.uid(),
        recovered_from = v_old_user,
        recovery_lineage = coalesce(v_member.recovery_lineage, '{}'::uuid[]) || array[v_old_user]::uuid[],
        recovery_verifier = extensions.crypt(p_new_recovery_code, extensions.gen_salt('bf', 10)),
        disconnected_at = now()
    where room_id = v_room.id and user_id = v_old_user;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'ok', true,
    'id', v_room.id,
    'code', v_room.code,
    'contractVersion', 2,
    'playerId', auth.uid(),
    'name', v_member.name,
    'color', v_member.color,
    'role', v_member.role,
    'requestedRole', v_member.requested_role,
    'recoveryCode', p_new_recovery_code
  );
end;
$$;

create or replace function public.yay_disqualify_player_v3(p_room_id uuid, p_player_id uuid)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  perform public.yay_set_v2_write();
  select * into v_room from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and contract_version = 2 for update;
  if not found then raise exception 'DQ is allowed only by the host between rounds'; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = p_player_id and role = 'player' for update;
  if not found then raise exception 'Player not found'; end if;
  update public.yay_members
    set disqualified = true, recovery_verifier = null
    where room_id = p_room_id and user_id = p_player_id;
end;
$$;

create or replace function public.yay_members_v2(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (
    select 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version = 2
  ) then
    raise exception 'Host is not authorized or room expired';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', user_id, 'name', name, 'color', color, 'role', role, 'requestedRole', requested_role,
      'connected', connected, 'displayOnly', display_only, 'queueOrder', queue_order,
      'recoveredFrom', recovered_from, 'recoveryLineage', recovery_lineage,
      'disqualified', disqualified
    ) order by name, user_id)
    from public.yay_members where room_id = p_room_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function
  public.yay_join_room_v3(text, text, text, text, text),
  public.yay_recover_player_v3(text, text, text),
  public.yay_disqualify_player_v3(uuid, uuid),
  public.yay_members_v2(uuid)
from public, anon, authenticated;

grant execute on function
  public.yay_join_room_v3(text, text, text, text, text),
  public.yay_recover_player_v3(text, text, text),
  public.yay_disqualify_player_v3(uuid, uuid)
to authenticated;

grant execute on function public.yay_members_v2(uuid) to authenticated;

create or replace function public.yay_start_game_v3(p_room_id uuid, p_game_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match_id uuid := gen_random_uuid();
  v_participant public.yay_room_participants;
  v_roster jsonb := '[]'::jsonb;
  v_player public.yay_members;
begin
  perform public.yay_set_v2_write();
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and phase = 'lobby' and contract_version = 2 for update;
  if not found then raise exception 'Host is not authorized or the room is not in the lobby'; end if;
  if p_game_id is null or p_game_id = '' or char_length(p_game_id) > 64 then
    raise exception 'Invalid game';
  end if;
  perform public.yay_reconcile_members(p_room_id);
  if (select count(*) from public.yay_members
      where room_id = p_room_id and role = 'player' and connected
        and not display_only and not disqualified) < 2 then
    raise exception 'At least two connected players are required';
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
        set user_id = v_player.user_id, name = v_player.name, color = v_player.color
        where id = v_participant.id
        returning * into v_participant;
    else
      insert into public.yay_room_participants(room_id, user_id, name, color)
        values (p_room_id, v_player.user_id, v_player.name, v_player.color)
        returning * into v_participant;
    end if;
    insert into public.yay_match_players(match_id, participant_id, name, color)
      values (v_match_id, v_participant.id, v_player.name, v_player.color);
    v_roster := v_roster || jsonb_build_object(
      'userId', v_player.user_id, 'participantId', v_participant.id
    );
  end loop;
  return jsonb_build_object('gameId', v_match_id, 'roster', v_roster);
end;
$$;

create or replace function public.yay_can_receive(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r
    left join public.yay_members m on m.room_id = r.id and m.user_id = auth.uid()
    where r.expires_at > now()
      and (r.host_id = auth.uid() or (m.user_id is not null and not m.disqualified))
      and (
        p_topic = 'room:' || r.code || ':' || r.id::text
        or p_topic = 'room:' || r.code || ':' || r.id::text || ':join'
        or exists (
          select 1 from public.yay_members p
          where p.room_id = r.id and not p.disqualified and (
            (
              not p.display_only
              and (r.host_id = auth.uid() or p.user_id = auth.uid())
              and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || p.user_id::text
            )
            or (
              p.display_only
              and (r.host_id = auth.uid() or p.user_id = auth.uid())
              and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || p.user_id::text
            )
            or (
              p.role = 'player' and not p.display_only and r.phase = 'game' and r.game_id is not null
              and (r.host_id = auth.uid() or p.user_id = auth.uid())
              and p_topic = 'room:' || r.code || ':' || r.id::text || ':out:' || p.user_id::text || ':' || r.game_id::text
            )
          )
        )
      )
  );
$$;

create or replace function public.yay_can_send(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r
    left join public.yay_members m on m.room_id = r.id and m.user_id = auth.uid()
    where r.expires_at > now() and (
      (r.host_id = auth.uid() and p_topic = 'room:' || r.code || ':' || r.id::text)
      or ((r.host_id = auth.uid() or (m.user_id is not null and not m.disqualified))
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':join')
      or (m.user_id is not null and not m.disqualified and not m.display_only
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
      or (m.user_id is not null and not m.disqualified and m.display_only
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || m.user_id::text)
      or (r.host_id = auth.uid() and r.phase = 'game' and r.game_id is not null and exists (
        select 1 from public.yay_members p where p.room_id = r.id
          and p.role = 'player' and not p.display_only and not p.disqualified
          and p_topic = 'room:' || r.code || ':' || r.id::text || ':out:' || p.user_id::text || ':' || r.game_id::text
      ))
    )
  );
$$;

create or replace function public.yay_can_read_presence(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r join public.yay_members m on m.room_id = r.id
    where r.expires_at > now() and not m.disqualified and (r.host_id = auth.uid() or m.user_id = auth.uid())
      and (
        (not m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
        or (m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || m.user_id::text)
      )
  );
$$;

create or replace function public.yay_can_write_presence(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r join public.yay_members m on m.room_id = r.id
    where r.expires_at > now() and m.user_id = auth.uid() and not m.disqualified
      and (
        (not m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
        or (m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || m.user_id::text)
      )
  );
$$;

create or replace function public.yay_room_available_v2(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  select * into v_room from public.yay_rooms
    where id = p_room_id and contract_version = 2 and expires_at > now() for share;
  if not found then return false; end if;
  if v_room.host_id = auth.uid() then return true; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = auth.uid();
  return found and not v_member.disqualified;
end;
$$;

revoke all on function public.yay_join_room_v2(text, text, text, text)
from public, anon, authenticated;
revoke all on function public.yay_room_available_v2(uuid) from public, anon, authenticated;
revoke all on function public.yay_start_game_v3(uuid, text) from public, anon, authenticated;
grant execute on function public.yay_room_available_v2(uuid) to authenticated;
grant execute on function public.yay_start_game_v3(uuid, text) to authenticated;
revoke all on function public.yay_start_game_v2(uuid, text) from authenticated, anon, public;

create or replace function public.yay_settle_match_v3(
  p_room_id uuid,
  p_match_id uuid,
  p_winner_participant_id uuid,
  p_placements jsonb,
  p_fingerprint text,
  p_walkover boolean
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_outcome jsonb;
  v_entry jsonb;
  v_count integer;
  v_eligible_count integer;
  v_expected_placement integer;
begin
  perform public.yay_set_v2_write();
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
      or jsonb_typeof(p_placements) <> 'array' or p_walkover is null then
    raise exception 'Invalid result';
  end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and contract_version = 2 for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  select * into v_match from public.yay_matches
    where id = p_match_id and room_id = p_room_id for update;
  if not found then raise exception 'Match not found'; end if;
  v_outcome := jsonb_build_object(
    'winnerId', p_winner_participant_id,
    'placements', p_placements,
    'walkover', p_walkover
  );
  if v_match.settled_at is not null then
    if v_match.fingerprint = p_fingerprint
        and v_match.winner_participant_id = p_winner_participant_id
        and v_match.outcome = v_outcome then
      return v_outcome;
    end if;
    raise exception 'This match was already settled differently';
  end if;
  if not exists (
    select 1 from public.yay_rooms
    where id = p_room_id and phase = 'game' and game_id = p_match_id and contract_version = 2
  ) then raise exception 'The match is no longer active'; end if;
  select count(*) into v_count from public.yay_match_players where match_id = p_match_id;
  if jsonb_array_length(p_placements) <> v_count then
    raise exception 'All frozen players need a final placement or DQ';
  end if;
  for v_entry in select value from jsonb_array_elements(p_placements)
  loop
    if jsonb_typeof(v_entry) <> 'object'
        or not (v_entry ? 'participantId')
        or not (v_entry ? 'placement')
        or not (v_entry ? 'disqualified')
        or not (v_entry ? 'points')
        or jsonb_typeof(v_entry->'disqualified') <> 'boolean'
        or jsonb_typeof(v_entry->'points') <> 'number'
        or (v_entry->>'points')::integer < 0
        or ((v_entry->>'disqualified')::boolean and
            jsonb_typeof(v_entry->'placement') <> 'null')
        or (not (v_entry->>'disqualified')::boolean and
            (jsonb_typeof(v_entry->'placement') <> 'number'
              or (v_entry->>'placement')::integer < 1
              or (v_entry->>'placement')::integer > v_count))
        or not exists (
          select 1 from public.yay_match_players
          where match_id = p_match_id and participant_id::text = v_entry->>'participantId'
        ) then
      raise exception 'Invalid player placement';
    end if;
  end loop;
  if (select count(distinct value->>'participantId') from jsonb_array_elements(p_placements)) <> v_count
      or exists (
        select 1 from jsonb_array_elements(p_placements)
        where value->>'participantId' = p_winner_participant_id::text
          and ((value->>'disqualified')::boolean or (value->>'placement')::integer <> 1)
      )
      or not exists (
        select 1 from jsonb_array_elements(p_placements)
        where value->>'participantId' = p_winner_participant_id::text
          and not (value->>'disqualified')::boolean and (value->>'placement')::integer = 1
      ) then
    raise exception 'Placements and winner do not agree';
  end if;
  select count(*) into v_eligible_count
    from jsonb_array_elements(p_placements)
    where not (value->>'disqualified')::boolean;
  if (p_walkover and v_eligible_count <> 1)
      or (not p_walkover and v_eligible_count < 2) then
    raise exception 'Walkover and eligible-player count do not agree';
  end if;
  for v_entry in
    select value from jsonb_array_elements(p_placements)
    where not (value->>'disqualified')::boolean
  loop
    select 1 + count(*) into v_expected_placement
      from jsonb_array_elements(p_placements) other
      where not (other.value->>'disqualified')::boolean
        and (other.value->>'points')::integer > (v_entry->>'points')::integer;
    if (v_entry->>'placement')::integer <> v_expected_placement then
      raise exception 'Placements do not match cumulative points';
    end if;
  end loop;
  if not p_walkover and not exists (
    select 1 from jsonb_array_elements(p_placements)
    where value->>'participantId' = p_winner_participant_id::text
      and (value->>'points')::integer >= 500
  ) then raise exception 'A normal Yuno match winner must reach 500 points'; end if;
  update public.yay_match_players mp set
    placement = (entry->>'placement')::integer,
    is_winner = mp.participant_id = p_winner_participant_id,
    disqualified = (entry->>'disqualified')::boolean,
    points = (entry->>'points')::integer
    from jsonb_array_elements(p_placements) entry
    where mp.match_id = p_match_id
      and mp.participant_id::text = entry->>'participantId';
  update public.yay_matches set
    fingerprint = p_fingerprint,
    winner_participant_id = p_winner_participant_id,
    outcome = v_outcome,
    walkover = p_walkover,
    settled_at = now()
    where id = p_match_id;
  return v_outcome;
end;
$$;

revoke all on function public.yay_settle_match_v2(uuid, uuid, uuid, jsonb, text)
from public, anon, authenticated;
revoke all on function public.yay_settle_match_v3(uuid, uuid, uuid, jsonb, text, boolean)
from public, anon, authenticated;
grant execute on function public.yay_settle_match_v3(uuid, uuid, uuid, jsonb, text, boolean)
to authenticated;
