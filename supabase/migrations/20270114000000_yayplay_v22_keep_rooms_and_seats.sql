-- YayPlay Platform v22 — rooms and seats no longer time out after a short break.
-- Keeps already-applied migrations immutable. Draft only — do not apply without approval.
--   1. A room stays open for 24 hours after the host was last seen (was 5 minutes).
--   2. A player keeps their seat until they leave or the host removes them (was 60 seconds in the lobby).
--   3. Leaving is now explicit, because nothing else frees a seat.

alter table public.yay_rooms alter column expires_at set default (now() + interval '24 hours');

-- Set when a player leaves during a game, so the seat is freed on the return to the lobby.
alter table public.yay_members add column left_at timestamptz;

create or replace function public.yay_reconcile_members(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_phase text; v_player_id uuid;
begin
  select phase into v_phase from public.yay_rooms where id = p_room_id for update;
  if not found then raise exception 'Room not found'; end if;
  -- Only watchers and displays are cleared; players and people waiting for a seat are kept.
  delete from public.yay_members
    where room_id = p_room_id and not connected
      and disconnected_at <= now() - interval '30 minutes'
      and role = 'spectator' and requested_role = 'spectator';
  if v_phase <> 'lobby' then return; end if;
  while (select count(*) from public.yay_members where room_id = p_room_id and role = 'player') < 10 loop
    select user_id into v_player_id from public.yay_members
      where room_id = p_room_id and role = 'spectator'
        and requested_role = 'player' and connected
      order by queue_order, user_id limit 1 for update;
    exit when not found;
    update public.yay_members set role = 'player', queue_order = null
      where room_id = p_room_id and user_id = v_player_id;
  end loop;
end;
$$;

create or replace function public.yay_heartbeat_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  update public.yay_rooms set expires_at = now() + interval '24 hours'
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version in (2, 4);
  if not found then raise exception 'Room expired or host is not authorized'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now()
    where user_id = auth.uid() or user_id in (
      select user_id from public.yay_members where room_id = p_room_id and connected
    );
end;
$$;

create or replace function public.yay_set_presence_v2(p_room_id uuid, p_player_id uuid, p_connected boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  if p_connected is null then raise exception 'Invalid presence'; end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version in (2, 4) for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_members set
    disconnected_at = case when p_connected then null when connected then now() else disconnected_at end,
    left_at = case when p_connected then null else left_at end,
    connected = p_connected
    where room_id = p_room_id and user_id = p_player_id;
  if not found then raise exception 'Member not found'; end if;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create or replace function public.yay_return_lobby_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version in (2, 4) for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  delete from public.yay_members
    where room_id = p_room_id and role = 'player' and not connected and user_id <> auth.uid()
      and (left_at is not null or disqualified);
  update public.yay_rooms set phase = 'lobby', game_id = null where id = p_room_id;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create function public.yay_leave_room_v22(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  perform public.yay_set_v2_write();
  select * into v_room from public.yay_rooms
    where id = p_room_id and contract_version in (2, 4) for update;
  if not found then return; end if;
  if v_room.host_id = auth.uid() then raise exception 'Use the host player-seat controls'; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = auth.uid() for update;
  if not found then return; end if;
  if v_room.phase = 'game' and v_member.role = 'player' then
    -- The match still needs this player's place, so only mark the seat.
    update public.yay_members
      set left_at = now(), connected = false, disconnected_at = coalesce(disconnected_at, now())
      where room_id = p_room_id and user_id = auth.uid();
  else
    delete from public.yay_members where room_id = p_room_id and user_id = auth.uid();
    perform public.yay_reconcile_members(p_room_id);
  end if;
end;
$$;

revoke all on function public.yay_leave_room_v22(uuid) from public, anon, authenticated;
grant execute on function public.yay_leave_room_v22(uuid) to authenticated;

-- Same as v14, plus the seats that are away when the game starts.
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
  -- A kept seat that is away sits this game out and is first in line for the next one.
  update public.yay_members
    set role = 'spectator', requested_role = 'player', queue_order = nextval('public.yay_queue_order')
    where room_id = p_room_id and role = 'player' and not connected and not disqualified;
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

-- Same as v6, plus whether the room is locked, so a refreshed host page shows the right button.
create or replace function public.yay_load_checkpoint_v6(
  p_room_id uuid
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_cp public.yay_checkpoints;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null then
    raise exception 'Invalid room ID';
  end if;
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now();
  if not found or v_room.host_id <> auth.uid() then
    return jsonb_build_object('status', 'expired');
  end if;
  select * into v_cp
    from public.yay_checkpoints
    where room_id = p_room_id and host_user_id = auth.uid();
  if not found then
    return jsonb_build_object('status', 'none', 'roomCode', v_room.code, 'locked', v_room.locked);
  end if;
  return jsonb_build_object(
    'status', 'found',
    'roomId', v_room.id,
    'roomCode', v_room.code,
    'locked', v_room.locked,
    'hostGeneration', v_cp.host_generation,
    'version', v_cp.version,
    'payload', v_cp.payload,
    'updatedAt', extract(epoch from v_cp.updated_at) * 1000
  );
end;
$$;
