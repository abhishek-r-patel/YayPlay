create table public.yay_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  phase text not null default 'lobby' check (phase in ('lobby', 'game')),
  game_id uuid,
  expires_at timestamptz not null default (now() + interval '5 minutes')
);

create sequence public.yay_queue_order;

create table public.yay_members (
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  role text not null check (role in ('player', 'spectator')),
  requested_role text not null check (requested_role in ('player', 'spectator')),
  connected boolean not null default false,
  disconnected_at timestamptz default now(),
  queue_order bigint,
  primary key (room_id, user_id)
);

create table public.yay_room_creations (
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.yay_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

create index yay_rooms_expiry_idx on public.yay_rooms(expires_at);
create index yay_rooms_host_idx on public.yay_rooms(host_id);
create index yay_members_user_idx on public.yay_members(user_id);
create index yay_members_queue_idx on public.yay_members(room_id, queue_order);
create index yay_room_creations_user_time_idx on public.yay_room_creations(user_id, created_at);
create index yay_room_creations_time_idx on public.yay_room_creations(created_at);
create index yay_identities_last_seen_idx on public.yay_identities(last_seen_at);

alter table public.yay_rooms enable row level security;
alter table public.yay_members enable row level security;
alter table public.yay_room_creations enable row level security;
alter table public.yay_identities enable row level security;
revoke all on public.yay_rooms, public.yay_members, public.yay_room_creations, public.yay_identities from public, anon, authenticated;
revoke all on sequence public.yay_queue_order from public, anon, authenticated;

create function public.yay_track_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_anonymous is true then
    insert into public.yay_identities(user_id) values (new.id);
  end if;
  return new;
end;
$$;

create trigger yayplay_track_identity after insert on auth.users
for each row execute function public.yay_track_identity();

create function public.yay_trim_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.btrim(p_name,
    E' \t\n\r\f' || pg_catalog.chr(11) || pg_catalog.chr(160) || pg_catalog.chr(5760) ||
    pg_catalog.chr(8192) || pg_catalog.chr(8193) || pg_catalog.chr(8194) || pg_catalog.chr(8195) ||
    pg_catalog.chr(8196) || pg_catalog.chr(8197) || pg_catalog.chr(8198) || pg_catalog.chr(8199) ||
    pg_catalog.chr(8200) || pg_catalog.chr(8201) || pg_catalog.chr(8202) || pg_catalog.chr(8232) ||
    pg_catalog.chr(8233) || pg_catalog.chr(8239) || pg_catalog.chr(8287) || pg_catalog.chr(12288) ||
    pg_catalog.chr(65279))
$$;

create function public.yay_create_room(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms;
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
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid room code';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from public.yay_room_creations
      where user_id = auth.uid() and created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'Room creation limit reached. Try again later.';
  end if;
  delete from public.yay_rooms where code = p_code and expires_at <= now();
  delete from public.yay_rooms where host_id = auth.uid();
  insert into public.yay_rooms(code, host_id) values (p_code, auth.uid()) returning * into v_room;
  insert into public.yay_room_creations(user_id) values (auth.uid());
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object('id', v_room.id, 'code', v_room.code);
end;
$$;

create function public.yay_reconcile_members(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_phase text; v_player_id uuid;
begin
  select phase into v_phase from public.yay_rooms where id = p_room_id for update;
  if not found then raise exception 'Room not found'; end if;
  delete from public.yay_members
    where room_id = p_room_id and not connected
      and disconnected_at <= now() - interval '60 seconds'
      and (v_phase = 'lobby' or role = 'spectator');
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

create function public.yay_join_room(p_code text, p_name text, p_color text, p_role text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_member public.yay_members; v_role text; v_name text;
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
  v_name := public.yay_trim_name(p_name);
  if p_code is null or p_name is null or p_color is null or p_role is null
    or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
    or char_length(v_name) not between 1 and 24
    or p_color !~ '^#[0-9A-Fa-f]{6}$'
    or p_role not in ('player', 'spectator') then
    raise exception 'Invalid join details';
  end if;
  select * into v_room from public.yay_rooms where code = p_code and expires_at > now() for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.host_id = auth.uid() then raise exception 'The host cannot join as a player'; end if;
  perform public.yay_reconcile_members(v_room.id);
  select * into v_member from public.yay_members where room_id = v_room.id and user_id = auth.uid();
  if found then
    update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
    return jsonb_build_object('id', v_room.id, 'code', v_room.code, 'playerId', v_member.user_id,
      'name', v_member.name, 'color', v_member.color, 'role', v_member.role, 'requestedRole', v_member.requested_role);
  end if;
  v_role := 'spectator';
  if p_role = 'player' and v_room.phase = 'lobby'
    and (select count(*) from public.yay_members where room_id = v_room.id and role = 'player') < 10
    and not exists (select 1 from public.yay_members where room_id = v_room.id
      and role = 'spectator' and requested_role = 'player' and connected) then
    v_role := 'player';
  elsif (select count(*) from public.yay_members where room_id = v_room.id and role = 'spectator') >= 20 then
    raise exception 'The spectator room is full';
  end if;
  insert into public.yay_members(room_id, user_id, name, color, role, requested_role)
  values (v_room.id, auth.uid(), v_name, p_color, v_role, p_role)
  returning * into v_member;
  if v_member.role = 'spectator' and p_role = 'player' then
    update public.yay_members set queue_order = nextval('public.yay_queue_order') where room_id = v_room.id and user_id = auth.uid();
  end if;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return jsonb_build_object('id', v_room.id, 'code', v_room.code, 'playerId', v_member.user_id,
    'name', v_member.name, 'color', v_member.color, 'role', v_member.role, 'requestedRole', v_member.requested_role);
end;
$$;

create function public.yay_heartbeat(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  update public.yay_rooms set expires_at = now() + interval '5 minutes'
  where id = p_room_id and host_id = auth.uid() and expires_at > now();
  if not found then raise exception 'Room expired or host is not authorized'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now()
  where user_id = auth.uid() or user_id in (
    select user_id from public.yay_members where room_id = p_room_id and connected
  );
end;
$$;

create function public.yay_cleanup() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_rooms integer; v_creations integer; v_users integer := 0; v_deleted integer; v_identity uuid;
begin
  delete from public.yay_rooms where id in (
    select id from public.yay_rooms where expires_at <= now()
    order by expires_at limit 100 for update skip locked
  );
  get diagnostics v_rooms = row_count;
  delete from public.yay_room_creations where ctid in (
    select ctid from public.yay_room_creations where created_at <= now() - interval '10 minutes'
    order by created_at limit 100 for update skip locked
  );
  get diagnostics v_creations = row_count;
  for v_identity in
    select i.user_id from public.yay_identities i join auth.users u on u.id = i.user_id
    where i.last_seen_at <= now() - interval '30 days' and u.is_anonymous is true
      and not exists (select 1 from public.yay_rooms r where r.host_id = i.user_id)
      and not exists (select 1 from public.yay_members m where m.user_id = i.user_id)
    order by i.last_seen_at limit 100
  loop
    if not pg_try_advisory_xact_lock(hashtextextended(v_identity::text, 1)) then continue; end if;
    delete from auth.users u
    where u.id = v_identity and u.is_anonymous is true
      and exists (select 1 from public.yay_identities i
        where i.user_id = u.id and i.last_seen_at <= now() - interval '30 days')
      and not exists (select 1 from public.yay_rooms r where r.host_id = u.id)
      and not exists (select 1 from public.yay_members m where m.user_id = u.id);
    get diagnostics v_deleted = row_count;
    v_users := v_users + v_deleted;
  end loop;
  return jsonb_build_object('rooms', v_rooms, 'creationRecords', v_creations, 'identities', v_users);
end;
$$;

create function public.yay_members(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.yay_rooms where id = p_room_id and host_id = auth.uid() and expires_at > now()) then
    raise exception 'Host is not authorized or room expired';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'id', user_id, 'name', name, 'color', color, 'role', role, 'requestedRole', requested_role,
    'connected', connected, 'queueOrder', queue_order
  ) order by name, user_id) from public.yay_members where room_id = p_room_id), '[]'::jsonb);
end;
$$;

create function public.yay_set_presence(p_room_id uuid, p_player_id uuid, p_connected boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_connected is null then raise exception 'Invalid presence'; end if;
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  perform 1 from public.yay_rooms where id = p_room_id and host_id = auth.uid() and expires_at > now() for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_members set
    disconnected_at = case when p_connected then null when connected then now() else disconnected_at end,
    connected = p_connected
  where room_id = p_room_id and user_id = p_player_id;
  if not found then raise exception 'Member not found'; end if;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now() where user_id in (auth.uid(), p_player_id);
end;
$$;

create function public.yay_request_seat(p_room_id uuid, p_requested boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_member public.yay_members;
begin
  if p_requested is null then raise exception 'Invalid seat request'; end if;
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  perform 1 from public.yay_rooms where id = p_room_id and expires_at > now() for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if not exists (select 1 from public.yay_members where room_id = p_room_id and user_id = auth.uid()) then
    raise exception 'Spectator membership required';
  end if;
  perform public.yay_reconcile_members(p_room_id);
  select * into v_member from public.yay_members where room_id = p_room_id and user_id = auth.uid();
  if not found or v_member.role <> 'spectator' then raise exception 'Spectator membership required'; end if;
  update public.yay_members set
    requested_role = case when p_requested then 'player' else 'spectator' end,
    queue_order = case
      when not p_requested then null
      when v_member.requested_role = 'player' then v_member.queue_order
      else nextval('public.yay_queue_order')
    end
  where room_id = p_room_id and user_id = auth.uid();
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
end;
$$;

create function public.yay_start_game(p_room_id uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_game_id uuid := gen_random_uuid();
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now() and phase = 'lobby' for update;
  if not found then raise exception 'Host is not authorized or the room is not in the lobby'; end if;
  perform public.yay_reconcile_members(p_room_id);
  if (select count(*) from public.yay_members where room_id = p_room_id and role = 'player' and connected) < 2 then
    raise exception 'At least two connected players are required';
  end if;
  update public.yay_rooms set phase = 'game', game_id = v_game_id where id = p_room_id;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
  return v_game_id;
end;
$$;

create function public.yay_return_lobby(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  perform 1 from public.yay_rooms where id = p_room_id and host_id = auth.uid() and expires_at > now() for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  delete from public.yay_members where room_id = p_room_id and role = 'player' and not connected;
  update public.yay_rooms set phase = 'lobby', game_id = null where id = p_room_id;
  perform public.yay_reconcile_members(p_room_id);
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
end;
$$;

create function public.yay_room_available(p_room_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_host uuid; v_expiry timestamptz;
begin
  select host_id, expires_at into v_host, v_expiry
  from public.yay_rooms where id = p_room_id for share;
  if not found or v_expiry <= pg_catalog.clock_timestamp() then return false; end if;
  return coalesce(v_host = auth.uid(), false) or exists (
    select 1 from public.yay_members m where m.room_id = p_room_id and m.user_id = auth.uid()
  );
end;
$$;

create function public.yay_close_room(p_room_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is not null then
    perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  end if;
  delete from public.yay_rooms where id = p_room_id and host_id = auth.uid();
  if not found then raise exception 'Host is not authorized or room not found'; end if;
  update public.yay_identities set last_seen_at = now() where user_id = auth.uid();
end;
$$;

create function public.yay_can_receive(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r
    left join public.yay_members m on m.room_id = r.id and m.user_id = auth.uid()
    where r.expires_at > now() and (r.host_id = auth.uid() or m.user_id is not null)
      and (
        p_topic = 'room:' || r.code || ':' || r.id::text
        or p_topic = 'room:' || r.code || ':' || r.id::text || ':join'
        or exists (
          select 1 from public.yay_members p where p.room_id = r.id
            and (r.host_id = auth.uid() or p.user_id = auth.uid())
            and (
              p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || p.user_id::text
              or (p.role = 'player' and r.phase = 'game' and r.game_id is not null
                and p_topic = 'room:' || r.code || ':' || r.id::text || ':out:' || p.user_id::text || ':' || r.game_id::text)
            )
        )
      )
  );
$$;

create function public.yay_can_send(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r
    left join public.yay_members m on m.room_id = r.id and m.user_id = auth.uid()
    where r.expires_at > now()
      and (
        (r.host_id = auth.uid() and p_topic = 'room:' || r.code || ':' || r.id::text)
        or ((r.host_id = auth.uid() or m.user_id is not null)
          and p_topic = 'room:' || r.code || ':' || r.id::text || ':join')
        or (m.user_id is not null
          and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text)
        or (r.host_id = auth.uid() and r.phase = 'game' and r.game_id is not null and exists (
          select 1 from public.yay_members p where p.room_id = r.id and p.role = 'player'
            and p_topic = 'room:' || r.code || ':' || r.id::text || ':out:' || p.user_id::text || ':' || r.game_id::text
        ))
      )
  );
$$;

create function public.yay_can_read_presence(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r join public.yay_members m on m.room_id = r.id
    where r.expires_at > now() and (r.host_id = auth.uid() or m.user_id = auth.uid())
      and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text
  );
$$;

create function public.yay_can_write_presence(p_topic text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.yay_rooms r join public.yay_members m on m.room_id = r.id
    where r.expires_at > now() and m.user_id = auth.uid()
      and p_topic = 'room:' || r.code || ':' || r.id::text || ':in:' || m.user_id::text
  );
$$;

revoke all on function public.yay_create_room(text), public.yay_join_room(text, text, text, text),
  public.yay_heartbeat(uuid), public.yay_members(uuid), public.yay_set_presence(uuid, uuid, boolean),
  public.yay_request_seat(uuid, boolean), public.yay_start_game(uuid), public.yay_return_lobby(uuid),
  public.yay_close_room(uuid), public.yay_room_available(uuid), public.yay_reconcile_members(uuid),
  public.yay_cleanup(), public.yay_track_identity(),
  public.yay_trim_name(text),
  public.yay_can_receive(text), public.yay_can_send(text),
  public.yay_can_read_presence(text), public.yay_can_write_presence(text) from public, anon, authenticated;
grant execute on function public.yay_create_room(text), public.yay_join_room(text, text, text, text),
  public.yay_heartbeat(uuid), public.yay_members(uuid), public.yay_set_presence(uuid, uuid, boolean),
  public.yay_request_seat(uuid, boolean), public.yay_start_game(uuid), public.yay_return_lobby(uuid),
  public.yay_close_room(uuid), public.yay_room_available(uuid), public.yay_can_receive(text), public.yay_can_send(text),
  public.yay_can_read_presence(text), public.yay_can_write_presence(text) to authenticated;

create policy "yayplay receive" on realtime.messages for select to authenticated
using ((realtime.messages.extension = 'broadcast' and public.yay_can_receive((select realtime.topic())))
    or (realtime.messages.extension = 'presence' and public.yay_can_read_presence((select realtime.topic()))));
create policy "yayplay send" on realtime.messages for insert to authenticated
with check ((realtime.messages.extension = 'broadcast' and public.yay_can_send((select realtime.topic())))
    or (realtime.messages.extension = 'presence' and public.yay_can_write_presence((select realtime.topic()))));
