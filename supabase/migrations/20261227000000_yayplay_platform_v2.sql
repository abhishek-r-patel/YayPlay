alter table public.yay_rooms
  add column contract_version smallint not null default 1,
  add constraint yay_rooms_contract_version_check check (contract_version in (1, 2));

alter table public.yay_members
  add column display_only boolean not null default false,
  add constraint yay_members_display_role_check check (
    not display_only or (
      role = 'spectator' and requested_role = 'spectator' and queue_order is null
    )
  );

create table public.yay_room_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);

create table public.yay_matches (
  id uuid primary key,
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  game_id text not null,
  fingerprint text,
  winner_participant_id uuid,
  outcome jsonb,
  started_at timestamptz not null default now(),
  settled_at timestamptz,
  check ((fingerprint is null) = (settled_at is null)),
  check ((outcome is null) = (settled_at is null)),
  check ((winner_participant_id is null) = (settled_at is null))
);

create table public.yay_match_players (
  match_id uuid not null references public.yay_matches(id) on delete cascade,
  participant_id uuid not null references public.yay_room_participants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  placement integer,
  is_winner boolean not null default false,
  primary key (match_id, participant_id),
  check (placement is null or placement between 1 and 10)
);

create index yay_room_participants_room_idx on public.yay_room_participants(room_id);
create index yay_matches_room_idx on public.yay_matches(room_id, started_at);
create index yay_match_players_participant_idx on public.yay_match_players(participant_id);

alter table public.yay_room_participants enable row level security;
alter table public.yay_matches enable row level security;
alter table public.yay_match_players enable row level security;
revoke all on public.yay_room_participants, public.yay_matches, public.yay_match_players
  from public, anon, authenticated;

create function public.yay_guard_v2_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_room uuid; v_version smallint;
begin
  if current_user = 'supabase_admin' or auth.uid() is null then return coalesce(new, old); end if;
  if tg_table_name = 'yay_rooms' then
    v_room := coalesce(new.id, old.id);
  else
    v_room := coalesce(new.room_id, old.room_id);
  end if;
  select r.contract_version into v_version from public.yay_rooms r where r.id = v_room;
  if v_version = 2 and current_setting('yayplay.contract_write', true) <> 'v2' then
    raise exception 'This room requires the current platform contract';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger yay_rooms_guard_v2_write
before update or delete on public.yay_rooms
for each row execute function public.yay_guard_v2_write();

create trigger yay_members_guard_v2_write
before insert or update or delete on public.yay_members
for each row execute function public.yay_guard_v2_write();

create function public.yay_set_v2_write() returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform set_config('yayplay.contract_write', 'v2', true);
end;
$$;

create function public.yay_create_room_v2(
  p_code text,
  p_host_play boolean,
  p_name text,
  p_color text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_name text;
begin
  perform public.yay_set_v2_write();
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or p_host_play is null then
    raise exception 'Invalid room details';
  end if;
  v_name := public.yay_trim_name(p_name);
  if p_host_play and (
      char_length(v_name) not between 1 and 24
      or p_color is null
      or p_color !~ '^#[0-9A-Fa-f]{6}$'
    ) then
    raise exception 'Enter a valid host nickname and avatar color';
  end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  if (select count(*) from public.yay_room_creations
      where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'Room creation limit reached. Try again later.';
  end if;
  perform 1 from public.yay_rooms where host_id = auth.uid() for update;
  delete from public.yay_rooms where code = p_code and expires_at <= now();
  delete from public.yay_rooms where host_id = auth.uid();
  insert into public.yay_rooms(code, host_id, contract_version)
    values (p_code, auth.uid(), 2) returning * into v_room;
  if p_host_play then
    insert into public.yay_members(
      room_id, user_id, name, color, role, requested_role, connected, disconnected_at, display_only
    ) values (v_room.id, auth.uid(), v_name, p_color, 'player', 'player', true, null, false);
  end if;
  insert into public.yay_room_creations(user_id) values (auth.uid());
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'contractVersion', v_room.contract_version,
    'hostUserId', auth.uid(),
    'hostPlayerId', case when p_host_play then auth.uid() else null end
  );
end;
$$;

create function public.yay_join_room_v2(p_code text, p_name text, p_color text, p_role text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members; v_role text; v_name text;
begin
  perform public.yay_set_v2_write();
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  v_name := public.yay_trim_name(p_name);
  if p_code is null or p_name is null or p_color is null or p_role is null
      or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or char_length(v_name) not between 1 and 24
      or p_color !~ '^#[0-9A-Fa-f]{6}$'
      or p_role not in ('player', 'spectator') then
    raise exception 'Invalid join details';
  end if;
  select * into v_room from public.yay_rooms
    where code = p_code and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Room not found, expired or using another contract'; end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  if v_room.host_id = auth.uid() then raise exception 'Use the host player-seat controls'; end if;
  perform public.yay_reconcile_members(v_room.id);
  select * into v_member from public.yay_members where room_id = v_room.id and user_id = auth.uid();
  if found then
    if v_member.display_only then raise exception 'A display cannot change to player or spectator'; end if;
    return jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', 2,
      'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
      'role', v_member.role, 'requestedRole', v_member.requested_role
    );
  end if;
  v_role := 'spectator';
  if p_role = 'player' and v_room.phase = 'lobby'
      and (select count(*) from public.yay_members where room_id = v_room.id and role = 'player') < 10
      and not exists (
        select 1 from public.yay_members
        where room_id = v_room.id and role = 'spectator' and requested_role = 'player' and connected
      ) then
    v_role := 'player';
  elsif (select count(*) from public.yay_members where room_id = v_room.id and role = 'spectator') >= 20 then
    raise exception 'The spectator room is full';
  end if;
  insert into public.yay_members(room_id, user_id, name, color, role, requested_role, display_only)
    values (v_room.id, auth.uid(), v_name, p_color, v_role, p_role, false)
    returning * into v_member;
  if v_member.role = 'spectator' and p_role = 'player' then
    update public.yay_members set queue_order = nextval('public.yay_queue_order')
      where room_id = v_room.id and user_id = auth.uid();
  end if;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id, 'code', v_room.code, 'contractVersion', 2,
    'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
    'role', v_member.role, 'requestedRole', v_member.requested_role
  );
end;
$$;

create function public.yay_join_display(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  perform public.yay_set_v2_write();
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid room code';
  end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  select * into v_room from public.yay_rooms
    where code = p_code and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Room not found, expired or unavailable to a display'; end if;
  if v_room.host_id = auth.uid() then raise exception 'The host cannot also connect as the display'; end if;
  select * into v_member from public.yay_members
    where room_id = v_room.id and user_id = auth.uid();
  if found then
    if not v_member.display_only then raise exception 'This session is already a participant'; end if;
    return jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', 2, 'playerId', v_member.user_id,
      'name', v_member.name, 'color', v_member.color, 'role', 'spectator',
      'requestedRole', 'spectator', 'displayOnly', true
    );
  end if;
  if (select count(*) from public.yay_members where room_id = v_room.id and role = 'spectator') >= 20 then
    raise exception 'The spectator room is full';
  end if;
  insert into public.yay_members(
    room_id, user_id, name, color, role, requested_role, connected, display_only
  ) values (v_room.id, auth.uid(), 'Shared display', '#00A492', 'spectator', 'spectator', false, true)
  returning * into v_member;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id, 'code', v_room.code, 'contractVersion', 2, 'playerId', v_member.user_id,
    'name', v_member.name, 'color', v_member.color, 'role', 'spectator',
    'requestedRole', 'spectator', 'displayOnly', true
  );
end;
$$;

create function public.yay_set_host_seat_v2(
  p_room_id uuid,
  p_wanted boolean,
  p_name text,
  p_color text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members; v_name text;
begin
  perform public.yay_set_v2_write();
  if p_wanted is null then raise exception 'Invalid host seat request'; end if;
  select * into v_room from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and phase = 'lobby' and contract_version = 2 for update;
  if not found then raise exception 'Host seat changes are available only in the lobby'; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = auth.uid();
  if p_wanted then
    v_name := public.yay_trim_name(p_name);
    if p_name is null or p_color is null or char_length(v_name) not between 1 and 24
        or p_color !~ '^#[0-9A-Fa-f]{6}$' then
      raise exception 'Enter a valid host nickname and avatar color';
    end if;
    if found then
      if v_member.display_only then raise exception 'Invalid host seat'; end if;
      update public.yay_members set
        name = v_name, color = p_color, requested_role = 'player',
        disconnected_at = null, connected = true,
        queue_order = case when role = 'spectator' and queue_order is null
          then nextval('public.yay_queue_order') else queue_order end
        where room_id = p_room_id and user_id = auth.uid();
    else
      if (select count(*) from public.yay_members where room_id = p_room_id and role = 'player') < 10
          and not exists (
            select 1 from public.yay_members where room_id = p_room_id
              and role = 'spectator' and requested_role = 'player' and connected
          ) then
        insert into public.yay_members(
          room_id, user_id, name, color, role, requested_role, connected, disconnected_at
        ) values (p_room_id, auth.uid(), v_name, p_color, 'player', 'player', true, null);
      elsif (select count(*) from public.yay_members
             where room_id = p_room_id and role = 'spectator') < 20 then
        insert into public.yay_members(
          room_id, user_id, name, color, role, requested_role, connected, disconnected_at, queue_order
        ) values (
          p_room_id, auth.uid(), v_name, p_color, 'spectator', 'player', true, null,
          nextval('public.yay_queue_order')
        );
      else
        raise exception 'The player queue and spectator room are full';
      end if;
    end if;
  elsif found then
    delete from public.yay_members where room_id = p_room_id and user_id = auth.uid();
  end if;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create function public.yay_heartbeat_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  update public.yay_rooms set expires_at = now() + interval '5 minutes'
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version = 2;
  if not found then raise exception 'Room expired or host is not authorized'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now()
    where user_id = auth.uid() or user_id in (
      select user_id from public.yay_members where room_id = p_room_id and connected
    );
end;
$$;

create function public.yay_members_v2(p_room_id uuid) returns jsonb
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
      'connected', connected, 'displayOnly', display_only, 'queueOrder', queue_order
    ) order by name, user_id)
    from public.yay_members where room_id = p_room_id
  ), '[]'::jsonb);
end;
$$;

create function public.yay_set_presence_v2(p_room_id uuid, p_player_id uuid, p_connected boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  if p_connected is null then raise exception 'Invalid presence'; end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_members set
    disconnected_at = case when p_connected then null when connected then now() else disconnected_at end,
    connected = p_connected
    where room_id = p_room_id and user_id = p_player_id;
  if not found then raise exception 'Member not found'; end if;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create function public.yay_request_seat_v2(p_room_id uuid, p_requested boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_member public.yay_members;
begin
  perform public.yay_set_v2_write();
  if p_requested is null then raise exception 'Invalid seat request'; end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Room not found or expired'; end if;
  select * into v_member from public.yay_members where room_id = p_room_id and user_id = auth.uid();
  if not found or v_member.role <> 'spectator' or v_member.display_only
      or v_member.user_id = (select host_id from public.yay_rooms where id = p_room_id) then
    raise exception 'Spectator membership required';
  end if;
  update public.yay_members set
    requested_role = case when p_requested then 'player' else 'spectator' end,
    queue_order = case
      when not p_requested then null
      when v_member.requested_role = 'player' then v_member.queue_order
      else nextval('public.yay_queue_order')
    end
    where room_id = p_room_id and user_id = auth.uid();
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create function public.yay_start_game_v2(p_room_id uuid, p_game_id text)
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
      where room_id = p_room_id and role = 'player' and connected and not display_only) < 2 then
    raise exception 'At least two connected players are required';
  end if;
  update public.yay_rooms set phase = 'game', game_id = v_match_id where id = p_room_id;
  insert into public.yay_matches(id, room_id, game_id) values (v_match_id, p_room_id, p_game_id);
  for v_player in
    select * from public.yay_members
    where room_id = p_room_id and role = 'player' and connected and not display_only
    order by user_id
  loop
    insert into public.yay_room_participants(room_id, user_id, name, color)
      values (p_room_id, v_player.user_id, v_player.name, v_player.color)
      on conflict (room_id, user_id) do update
        set name = excluded.name, color = excluded.color
      returning * into v_participant;
    insert into public.yay_match_players(match_id, participant_id, name, color)
      values (v_match_id, v_participant.id, v_player.name, v_player.color);
    v_roster := v_roster || jsonb_build_object(
      'userId', v_player.user_id,
      'participantId', v_participant.id
    );
  end loop;
  return jsonb_build_object('gameId', v_match_id, 'roster', v_roster);
end;
$$;

create function public.yay_settle_match_v2(
  p_room_id uuid,
  p_match_id uuid,
  p_winner_participant_id uuid,
  p_placements jsonb,
  p_fingerprint text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_outcome jsonb;
  v_player public.yay_match_players;
  v_entry jsonb;
  v_count integer;
begin
  perform public.yay_set_v2_write();
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
      or jsonb_typeof(p_placements) <> 'array' then
    raise exception 'Invalid result';
  end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and phase = 'game' and game_id = p_match_id and contract_version = 2 for update;
  if not found then raise exception 'Host is not authorized or match has changed'; end if;
  select * into v_match from public.yay_matches
    where id = p_match_id and room_id = p_room_id for update;
  if not found then raise exception 'Match not found'; end if;
  if v_match.settled_at is not null then
    v_outcome := jsonb_build_object('winnerId', v_match.winner_participant_id, 'placements', v_match.outcome->'placements');
    if v_match.fingerprint = p_fingerprint
        and v_match.winner_participant_id = p_winner_participant_id
        and v_outcome->'placements' = p_placements then
      return v_outcome;
    end if;
    raise exception 'This match was already settled differently';
  end if;
  select count(*) into v_count from public.yay_match_players where match_id = p_match_id;
  if jsonb_array_length(p_placements) <> v_count then raise exception 'All frozen players need a placement'; end if;
  for v_entry in select value from jsonb_array_elements(p_placements)
  loop
    if jsonb_typeof(v_entry) <> 'object'
        or not (v_entry ? 'participantId')
        or not (v_entry ? 'placement')
        or jsonb_typeof(v_entry->'placement') <> 'number'
        or not exists (
          select 1 from public.yay_match_players
          where match_id = p_match_id and participant_id::text = v_entry->>'participantId'
        ) then
      raise exception 'Invalid player placement';
    end if;
  end loop;
  if (select count(distinct value->>'participantId') from jsonb_array_elements(p_placements)) <> v_count
      or (select count(distinct (value->>'placement')::integer) from jsonb_array_elements(p_placements)) <> v_count
      or exists (
        select 1 from jsonb_array_elements(p_placements)
        where (value->>'placement')::integer < 1 or (value->>'placement')::integer > v_count
      )
      or not exists (
        select 1 from jsonb_array_elements(p_placements)
        where value->>'participantId' = p_winner_participant_id::text and (value->>'placement')::integer = 1
      ) then
    raise exception 'Placements and winner do not agree';
  end if;
  for v_player in select * from public.yay_match_players where match_id = p_match_id
  loop
    update public.yay_match_players set
      placement = (
        select (value->>'placement')::integer from jsonb_array_elements(p_placements) value
        where value->>'participantId' = v_player.participant_id::text
      ),
      is_winner = v_player.participant_id = p_winner_participant_id
      where match_id = p_match_id and participant_id = v_player.participant_id;
  end loop;
  v_outcome := jsonb_build_object('winnerId', p_winner_participant_id, 'placements', p_placements);
  update public.yay_matches set
    fingerprint = p_fingerprint,
    winner_participant_id = p_winner_participant_id,
    outcome = v_outcome,
    settled_at = now()
    where id = p_match_id;
  return v_outcome;
end;
$$;

create function public.yay_room_standings_v2(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (
    select 1 from public.yay_rooms r
    where r.id = p_room_id and r.expires_at > now() and r.contract_version = 2
      and (r.host_id = auth.uid() or exists (
        select 1 from public.yay_members m where m.room_id = r.id and m.user_id = auth.uid()
      ))
  ) then
    raise exception 'Room membership is required';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'color', p.color,
      'wins', coalesce((
        select count(*) from public.yay_match_players mp
        join public.yay_matches m on m.id = mp.match_id
        where mp.participant_id = p.id and mp.is_winner and m.settled_at is not null
      ), 0)
    ) order by p.created_at, p.id)
    from public.yay_room_participants p
    where p.room_id = p_room_id
  ), '[]'::jsonb);
end;
$$;

create function public.yay_return_lobby_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version = 2 for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  delete from public.yay_members
    where room_id = p_room_id and role = 'player' and not connected and user_id <> auth.uid();
  update public.yay_rooms set phase = 'lobby', game_id = null where id = p_room_id;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create function public.yay_room_available_v2(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_room public.yay_rooms;
begin
  select * into v_room from public.yay_rooms where id = p_room_id and contract_version = 2 for share;
  if not found or v_room.expires_at <= pg_catalog.clock_timestamp() then return false; end if;
  return coalesce(v_room.host_id = auth.uid(), false) or exists (
    select 1 from public.yay_members m where m.room_id = p_room_id and m.user_id = auth.uid()
  );
end;
$$;

create function public.yay_close_room_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  delete from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and contract_version = 2;
  if not found then raise exception 'Host is not authorized or room not found'; end if;
end;
$$;

create or replace function public.yay_can_receive(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r
    left join public.yay_members m on m.room_id = r.id and m.user_id = auth.uid()
    where r.expires_at > now() and (r.host_id = auth.uid() or m.user_id is not null)
      and (
        p_topic = 'room:' || r.code || ':' || r.id::text
        or p_topic = 'room:' || r.code || ':' || r.id::text || ':join'
        or exists (
          select 1 from public.yay_members p
          where p.room_id = r.id and (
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
      or ((r.host_id = auth.uid() or m.user_id is not null)
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':join')
      or (m.user_id is not null and not m.display_only
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
      or (m.user_id is not null and m.display_only
        and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || m.user_id::text)
      or (r.host_id = auth.uid() and r.phase = 'game' and r.game_id is not null and exists (
        select 1 from public.yay_members p where p.room_id = r.id
          and p.role = 'player' and not p.display_only
          and p_topic = 'room:' || r.code || ':' || r.id::text || ':out:' || p.user_id::text || ':' || r.game_id::text
      ))
    )
  );
$$;

create or replace function public.yay_can_read_presence(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r join public.yay_members m on m.room_id = r.id
    where r.expires_at > now() and (r.host_id = auth.uid() or m.user_id = auth.uid())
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
    where r.expires_at > now() and m.user_id = auth.uid()
      and (
        (not m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
        or (m.display_only and p_topic = 'room:' || r.code || ':' || r.id::text || ':display:' || m.user_id::text)
      )
  );
$$;

revoke all on function
  public.yay_set_v2_write(),
  public.yay_create_room_v2(text, boolean, text, text),
  public.yay_join_room_v2(text, text, text, text),
  public.yay_join_display(text),
  public.yay_set_host_seat_v2(uuid, boolean, text, text),
  public.yay_heartbeat_v2(uuid),
  public.yay_members_v2(uuid),
  public.yay_set_presence_v2(uuid, uuid, boolean),
  public.yay_request_seat_v2(uuid, boolean),
  public.yay_start_game_v2(uuid, text),
  public.yay_settle_match_v2(uuid, uuid, uuid, jsonb, text),
  public.yay_room_standings_v2(uuid),
  public.yay_return_lobby_v2(uuid),
  public.yay_room_available_v2(uuid),
  public.yay_close_room_v2(uuid),
  public.yay_guard_v2_write()
from public, anon, authenticated;

grant execute on function
  public.yay_create_room_v2(text, boolean, text, text),
  public.yay_join_room_v2(text, text, text, text),
  public.yay_join_display(text),
  public.yay_set_host_seat_v2(uuid, boolean, text, text),
  public.yay_heartbeat_v2(uuid),
  public.yay_members_v2(uuid),
  public.yay_set_presence_v2(uuid, uuid, boolean),
  public.yay_request_seat_v2(uuid, boolean),
  public.yay_start_game_v2(uuid, text),
  public.yay_settle_match_v2(uuid, uuid, uuid, jsonb, text),
  public.yay_room_standings_v2(uuid),
  public.yay_return_lobby_v2(uuid),
  public.yay_room_available_v2(uuid),
  public.yay_close_room_v2(uuid)
to authenticated;

alter function public.yay_create_room(text) rename to yay_create_room_v1_impl;
alter function public.yay_join_room(text, text, text, text) rename to yay_join_room_v1_impl;
alter function public.yay_heartbeat(uuid) rename to yay_heartbeat_v1_impl;
alter function public.yay_members(uuid) rename to yay_members_v1_impl;
alter function public.yay_set_presence(uuid, uuid, boolean) rename to yay_set_presence_v1_impl;
alter function public.yay_request_seat(uuid, boolean) rename to yay_request_seat_v1_impl;
alter function public.yay_start_game(uuid) rename to yay_start_game_v1_impl;
alter function public.yay_return_lobby(uuid) rename to yay_return_lobby_v1_impl;
alter function public.yay_room_available(uuid) rename to yay_room_available_v1_impl;
alter function public.yay_close_room(uuid) rename to yay_close_room_v1_impl;

create function public.yay_create_room(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return public.yay_create_room_v1_impl(p_code);
end;
$$;

create function public.yay_join_room(p_code text, p_name text, p_color text, p_role text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (
    select 1 from public.yay_rooms where code = p_code and expires_at > now() and contract_version <> 1
  ) then raise exception 'This room requires the current app'; end if;
  return public.yay_join_room_v1_impl(p_code, p_name, p_color, p_role);
end;
$$;

create function public.yay_heartbeat(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  perform public.yay_heartbeat_v1_impl(p_room_id);
end;
$$;

create function public.yay_members(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  return public.yay_members_v1_impl(p_room_id);
end;
$$;

create function public.yay_set_presence(
  p_room_id uuid, p_player_id uuid, p_connected boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  perform public.yay_set_presence_v1_impl(p_room_id, p_player_id, p_connected);
end;
$$;

create function public.yay_request_seat(p_room_id uuid, p_requested boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  perform public.yay_request_seat_v1_impl(p_room_id, p_requested);
end;
$$;

create function public.yay_start_game(p_room_id uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  return public.yay_start_game_v1_impl(p_room_id);
end;
$$;

create function public.yay_return_lobby(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  perform public.yay_return_lobby_v1_impl(p_room_id);
end;
$$;

create function public.yay_room_available(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then return false; end if;
  return public.yay_room_available_v1_impl(p_room_id);
end;
$$;

create function public.yay_close_room(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.yay_rooms where id = p_room_id and contract_version <> 1)
  then raise exception 'This room requires the current app'; end if;
  perform public.yay_close_room_v1_impl(p_room_id);
end;
$$;

revoke all on function
  public.yay_create_room(text),
  public.yay_join_room(text, text, text, text),
  public.yay_heartbeat(uuid),
  public.yay_members(uuid),
  public.yay_set_presence(uuid, uuid, boolean),
  public.yay_request_seat(uuid, boolean),
  public.yay_start_game(uuid),
  public.yay_return_lobby(uuid),
  public.yay_room_available(uuid),
  public.yay_close_room(uuid),
  public.yay_create_room_v1_impl(text),
  public.yay_join_room_v1_impl(text, text, text, text),
  public.yay_heartbeat_v1_impl(uuid),
  public.yay_members_v1_impl(uuid),
  public.yay_set_presence_v1_impl(uuid, uuid, boolean),
  public.yay_request_seat_v1_impl(uuid, boolean),
  public.yay_start_game_v1_impl(uuid),
  public.yay_return_lobby_v1_impl(uuid),
  public.yay_room_available_v1_impl(uuid),
  public.yay_close_room_v1_impl(uuid)
from public, anon, authenticated;

grant execute on function
  public.yay_create_room(text),
  public.yay_join_room(text, text, text, text),
  public.yay_heartbeat(uuid),
  public.yay_members(uuid),
  public.yay_set_presence(uuid, uuid, boolean),
  public.yay_request_seat(uuid, boolean),
  public.yay_start_game(uuid),
  public.yay_return_lobby(uuid),
  public.yay_room_available(uuid),
  public.yay_close_room(uuid)
to authenticated;
