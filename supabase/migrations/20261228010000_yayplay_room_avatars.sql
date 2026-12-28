alter table public.yay_members
  add column avatar_id text not null default '08-star'
    check (avatar_id in (
      '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
      '08-star', '09-fox', '10-bear', '11-frog',
      '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
      '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
      '23-mushroom', '25-planet', '26-moon', '27-lightning',
      '28-controller', '29-ice-cream', '31-paw', '32-heart',
      '33-balloon', '35-flower', '36-cloud', '37-flame',
      '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
      '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
      '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
      '53-trophy', '54-gem'
    ));

alter table public.yay_room_participants
  add column avatar_id text not null default '08-star'
    check (avatar_id in (
      '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
      '08-star', '09-fox', '10-bear', '11-frog',
      '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
      '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
      '23-mushroom', '25-planet', '26-moon', '27-lightning',
      '28-controller', '29-ice-cream', '31-paw', '32-heart',
      '33-balloon', '35-flower', '36-cloud', '37-flame',
      '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
      '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
      '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
      '53-trophy', '54-gem'
    ));

alter table public.yay_match_players
  add column avatar_id text not null default '08-star'
    check (avatar_id in (
      '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
      '08-star', '09-fox', '10-bear', '11-frog',
      '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
      '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
      '23-mushroom', '25-planet', '26-moon', '27-lightning',
      '28-controller', '29-ice-cream', '31-paw', '32-heart',
      '33-balloon', '35-flower', '36-cloud', '37-flame',
      '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
      '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
      '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
      '53-trophy', '54-gem'
    ));

alter table public.yay_rooms
  drop constraint yay_rooms_contract_version_check,
  add constraint yay_rooms_contract_version_check
    check (contract_version in (1, 2, 4));

create or replace function public.yay_guard_v2_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_room uuid; v_version smallint; v_write_contract text;
begin
  if current_user = 'supabase_admin' or auth.uid() is null then return coalesce(new, old); end if;
  if tg_table_name = 'yay_rooms' then
    v_room := coalesce(new.id, old.id);
  else
    v_room := coalesce(new.room_id, old.room_id);
  end if;
  select r.contract_version into v_version from public.yay_rooms r where r.id = v_room;
  v_write_contract := coalesce(current_setting('yayplay.contract_write', true), '');
  if (v_version = 2 and v_write_contract <> 'v2')
      or (v_version = 4 and v_write_contract not in ('v2', 'v4')) then
    raise exception 'This room requires the current platform contract';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create function public.yay_set_v4_write() returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform set_config('yayplay.contract_write', 'v4', true);
end;
$$;

create function public.yay_create_room_v4(
  p_code text,
  p_host_play boolean,
  p_name text,
  p_color text,
  p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_name text;
begin
  perform public.yay_set_v4_write();
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or p_host_play is null or p_avatar_id is null
      or p_avatar_id not in (
        '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
        '08-star', '09-fox', '10-bear', '11-frog',
        '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
        '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
        '23-mushroom', '25-planet', '26-moon', '27-lightning',
        '28-controller', '29-ice-cream', '31-paw', '32-heart',
        '33-balloon', '35-flower', '36-cloud', '37-flame',
        '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
        '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
        '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
        '53-trophy', '54-gem'
      ) then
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
  perform public.yay_set_v2_write();
  delete from public.yay_rooms where code = p_code and expires_at <= now();
  delete from public.yay_rooms where host_id = auth.uid();
  perform public.yay_set_v4_write();
  insert into public.yay_rooms(code, host_id, contract_version)
    values (p_code, auth.uid(), 4) returning * into v_room;
  if p_host_play then
    insert into public.yay_members(
      room_id, user_id, name, color, role, requested_role, connected,
      disconnected_at, display_only, avatar_id
    ) values (
      v_room.id, auth.uid(), v_name, p_color, 'player', 'player', true,
      null, false, p_avatar_id
    );
  end if;
  insert into public.yay_room_creations(user_id) values (auth.uid());
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'contractVersion', 4,
    'hostUserId', auth.uid(),
    'hostPlayerId', case when p_host_play then auth.uid() else null end
  );
end;
$$;

create function public.yay_join_room_v4(
  p_code text,
  p_name text,
  p_color text,
  p_role text,
  p_recovery_code text,
  p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp, extensions as $$
declare
  v_room public.yay_rooms;
  v_member public.yay_members;
  v_role text;
  v_name text;
begin
  perform public.yay_set_v4_write();
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  v_name := public.yay_trim_name(p_name);
  if p_code is null or p_name is null or p_color is null or p_role is null
      or p_recovery_code is null or p_avatar_id is null
      or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or char_length(v_name) not between 1 and 24
      or p_color !~ '^#[0-9A-Fa-f]{6}$'
      or p_role not in ('player', 'spectator')
      or p_recovery_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$'
      or p_avatar_id not in (
        '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
        '08-star', '09-fox', '10-bear', '11-frog',
        '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
        '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
        '23-mushroom', '25-planet', '26-moon', '27-lightning',
        '28-controller', '29-ice-cream', '31-paw', '32-heart',
        '33-balloon', '35-flower', '36-cloud', '37-flame',
        '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
        '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
        '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
        '53-trophy', '54-gem'
      ) then
    raise exception 'Invalid join details';
  end if;
  select * into v_room from public.yay_rooms
    where code = p_code and expires_at > now() and contract_version = 4 for update;
  if not found then raise exception 'Room not found, expired or using another contract'; end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  if v_room.host_id = auth.uid() then raise exception 'Use the host player-seat controls'; end if;
  perform public.yay_reconcile_members(v_room.id);
  select * into v_member from public.yay_members where room_id = v_room.id and user_id = auth.uid();
  if found then
    if v_member.display_only then raise exception 'A display cannot change to player or spectator'; end if;
    if v_member.disqualified then raise exception 'This seat is disqualified for the match'; end if;
    if v_member.recovery_verifier is null or
        extensions.crypt(p_recovery_code, v_member.recovery_verifier) <> v_member.recovery_verifier then
      update public.yay_members
        set recovery_verifier = extensions.crypt(p_recovery_code, extensions.gen_salt('bf', 10)),
            recovered_from = null
        where room_id = v_room.id and user_id = auth.uid();
    end if;
    return jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', 4,
      'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
      'avatarId', v_member.avatar_id, 'role', v_member.role,
      'requestedRole', v_member.requested_role, 'recoveryCode', p_recovery_code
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
  insert into public.yay_members(
    room_id, user_id, name, color, role, requested_role, display_only, avatar_id,
    recovery_verifier
  ) values (
    v_room.id, auth.uid(), v_name, p_color, v_role, p_role, false, p_avatar_id,
    extensions.crypt(p_recovery_code, extensions.gen_salt('bf', 10))
  ) returning * into v_member;
  if v_member.role = 'spectator' and p_role = 'player' then
    update public.yay_members set queue_order = nextval('public.yay_queue_order')
      where room_id = v_room.id and user_id = auth.uid();
  end if;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id, 'code', v_room.code, 'contractVersion', 4,
    'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
    'avatarId', v_member.avatar_id, 'role', v_member.role,
    'requestedRole', v_member.requested_role, 'recoveryCode', p_recovery_code
  );
end;
$$;

create function public.yay_join_display_v4(p_code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  perform public.yay_set_v4_write();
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
    where code = p_code and expires_at > now() and contract_version = 4 for update;
  if not found then raise exception 'Room not found, expired or unavailable to a display'; end if;
  if v_room.host_id = auth.uid() then raise exception 'The host cannot also connect as the display'; end if;
  select * into v_member from public.yay_members
    where room_id = v_room.id and user_id = auth.uid();
  if found then
    if not v_member.display_only then raise exception 'This session is already a participant'; end if;
    return jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', 4,
      'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
      'avatarId', '08-star', 'role', 'spectator', 'requestedRole', 'spectator',
      'displayOnly', true
    );
  end if;
  if (select count(*) from public.yay_members where room_id = v_room.id and role = 'spectator') >= 20 then
    raise exception 'The spectator room is full';
  end if;
  insert into public.yay_members(
    room_id, user_id, name, color, avatar_id, role, requested_role, connected, display_only
  ) values (
    v_room.id, auth.uid(), 'Shared display', '#00A492', '08-star',
    'spectator', 'spectator', false, true
  ) returning * into v_member;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object(
    'id', v_room.id, 'code', v_room.code, 'contractVersion', 4,
    'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
    'avatarId', v_member.avatar_id, 'role', 'spectator',
    'requestedRole', 'spectator', 'displayOnly', true
  );
end;
$$;

create function public.yay_recover_player_v4(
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
  perform public.yay_set_v4_write();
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
    where code = p_code and expires_at > now() and contract_version = 4 for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.host_id = auth.uid() then raise exception 'The host cannot claim a player seat with a recovery code'; end if;
  if exists (
    select 1 from public.yay_members where room_id = v_room.id and user_id = auth.uid()
  ) then raise exception 'This session already has a seat in the room'; end if;
  insert into public.yay_recovery_attempts(room_id)
    values (v_room.id) on conflict (room_id) do nothing;
  select * into v_attempt from public.yay_recovery_attempts
    where room_id = v_room.id for update;
  if v_attempt.window_started_at <= now() - interval '10 minutes' then
    update public.yay_recovery_attempts
      set window_started_at = now(), attempts = 0
      where room_id = v_room.id returning * into v_attempt;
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
    'contractVersion', 4,
    'playerId', auth.uid(),
    'name', v_member.name,
    'color', v_member.color,
    'avatarId', v_member.avatar_id,
    'role', v_member.role,
    'requestedRole', v_member.requested_role,
    'recoveryCode', p_new_recovery_code
  );
end;
$$;

create function public.yay_set_host_seat_v4(
  p_room_id uuid,
  p_wanted boolean,
  p_name text,
  p_color text,
  p_avatar_id text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members; v_name text;
begin
  perform public.yay_set_v4_write();
  if p_wanted is null then raise exception 'Invalid host seat request'; end if;
  select * into v_room from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and phase = 'lobby' and contract_version = 4 for update;
  if not found then raise exception 'Host seat changes are available only in the lobby'; end if;
  if p_wanted and (
      p_avatar_id is null or p_avatar_id not in (
        '01-cat', '02-dog', '03-rabbit', '04-bird', '05-fish', '06-ghost',
        '08-star', '09-fox', '10-bear', '11-frog',
        '13-owl', '14-penguin', '15-bee', '16-butterfly', '17-octopus',
        '18-crab', '19-dinosaur', '20-snail', '21-seahorse', '22-dolphin',
        '23-mushroom', '25-planet', '26-moon', '27-lightning',
        '28-controller', '29-ice-cream', '31-paw', '32-heart',
        '33-balloon', '35-flower', '36-cloud', '37-flame',
        '38-music-note', '39-bell', '40-apple', '41-cherries', '42-strawberry',
        '43-leaf', '44-tree', '45-cactus', '46-crown', '47-anchor',
        '48-shield', '49-sun', '50-rainbow', '51-snowflake', '52-water-drop',
        '53-trophy', '54-gem'
      )
    ) then
    raise exception 'Invalid avatar';
  end if;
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
        name = v_name, color = p_color, avatar_id = p_avatar_id,
        requested_role = 'player', disconnected_at = null, connected = true,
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
          room_id, user_id, name, color, role, requested_role, connected, disconnected_at, avatar_id
        ) values (p_room_id, auth.uid(), v_name, p_color, 'player', 'player', true, null, p_avatar_id);
      elsif (select count(*) from public.yay_members
             where room_id = p_room_id and role = 'spectator') < 20 then
        insert into public.yay_members(
          room_id, user_id, name, color, role, requested_role, connected,
          disconnected_at, queue_order, avatar_id
        ) values (
          p_room_id, auth.uid(), v_name, p_color, 'spectator', 'player', true, null,
          nextval('public.yay_queue_order'), p_avatar_id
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

create function public.yay_members_v4(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (
    select 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version = 4
  ) then
    raise exception 'Host is not authorized or room expired';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', user_id, 'name', name, 'color', color, 'avatarId', avatar_id,
      'role', role, 'requestedRole', requested_role, 'connected', connected,
      'displayOnly', display_only, 'queueOrder', queue_order,
      'recoveredFrom', recovered_from, 'recoveryLineage', recovery_lineage,
      'disqualified', disqualified
    ) order by name, user_id)
    from public.yay_members where room_id = p_room_id
  ), '[]'::jsonb);
end;
$$;

create function public.yay_start_game_v4(p_room_id uuid, p_game_id text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match_id uuid := gen_random_uuid();
  v_participant public.yay_room_participants;
  v_roster jsonb := '[]'::jsonb;
  v_player public.yay_members;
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

create function public.yay_room_standings_v4(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (
    select 1 from public.yay_rooms r
    where r.id = p_room_id and r.expires_at > now() and r.contract_version = 4
      and (r.host_id = auth.uid() or exists (
        select 1 from public.yay_members m
        where m.room_id = r.id and m.user_id = auth.uid() and not m.disqualified
      ))
  ) then
    raise exception 'Room membership is required';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'color', p.color,
      'avatarId', p.avatar_id,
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

revoke all on function
  public.yay_set_v4_write(),
  public.yay_create_room_v4(text, boolean, text, text, text),
  public.yay_join_room_v4(text, text, text, text, text, text),
  public.yay_join_display_v4(text),
  public.yay_recover_player_v4(text, text, text),
  public.yay_set_host_seat_v4(uuid, boolean, text, text, text),
  public.yay_members_v4(uuid),
  public.yay_start_game_v4(uuid, text),
  public.yay_room_standings_v4(uuid),
  public.yay_guard_v2_write()
from public, anon, authenticated;

grant execute on function
  public.yay_create_room_v4(text, boolean, text, text, text),
  public.yay_join_room_v4(text, text, text, text, text, text),
  public.yay_join_display_v4(text),
  public.yay_recover_player_v4(text, text, text),
  public.yay_set_host_seat_v4(uuid, boolean, text, text, text),
  public.yay_members_v4(uuid),
  public.yay_start_game_v4(uuid, text),
  public.yay_room_standings_v4(uuid)
to authenticated;


create or replace function public.yay_heartbeat_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  update public.yay_rooms set expires_at = now() + interval '5 minutes'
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
    connected = p_connected
    where room_id = p_room_id and user_id = p_player_id;
  if not found then raise exception 'Member not found'; end if;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create or replace function public.yay_request_seat_v2(p_room_id uuid, p_requested boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_member public.yay_members;
begin
  perform public.yay_set_v2_write();
  if p_requested is null then raise exception 'Invalid seat request'; end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and expires_at > now() and contract_version in (2, 4) for update;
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

create or replace function public.yay_return_lobby_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and contract_version in (2, 4) for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  delete from public.yay_members
    where room_id = p_room_id and role = 'player' and not connected and user_id <> auth.uid();
  update public.yay_rooms set phase = 'lobby', game_id = null where id = p_room_id;
  perform public.yay_reconcile_members(p_room_id);
end;
$$;

create or replace function public.yay_close_room_v2(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public.yay_set_v2_write();
  delete from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and contract_version in (2, 4);
  if not found then raise exception 'Host is not authorized or room not found'; end if;
end;
$$;

create or replace function public.yay_room_available_v2(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members;
begin
  select * into v_room from public.yay_rooms
    where id = p_room_id and contract_version in (2, 4) and expires_at > now() for share;
  if not found then return false; end if;
  if v_room.host_id = auth.uid() then return true; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = auth.uid();
  return found and not v_member.disqualified;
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
      and contract_version in (2, 4) for update;
  if not found then raise exception 'DQ is allowed only by the host between rounds'; end if;
  select * into v_member from public.yay_members
    where room_id = p_room_id and user_id = p_player_id and role = 'player' for update;
  if not found then raise exception 'Player not found'; end if;
  update public.yay_members
    set disqualified = true, recovery_verifier = null
    where room_id = p_room_id and user_id = p_player_id;
end;
$$;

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
      and contract_version in (2, 4) for update;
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
    where id = p_room_id and phase = 'game' and game_id = p_match_id and contract_version in (2, 4)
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
