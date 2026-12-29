-- YayPlay Platform v5 (LOCAL DRAFT — do not apply to hosted DB without explicit approval)
-- Adds:
--   1. Host-only room lock (`yay_rooms.locked` + `yay_set_room_lock_v5`)
--   2. Host-only member removal with room-scoped kick fence (`yay_kicked_members` + `yay_kick_member_v5`)
--   3. Reverse-QR TV/display pairing (`yay_display_pairings` + create/approve/check RPCs)

alter table public.yay_rooms
  add column if not exists locked boolean not null default false;

create table if not exists public.yay_kicked_members (
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  user_id uuid not null,
  kicked_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.yay_kicked_members enable row level security;
revoke all on public.yay_kicked_members from public, anon, authenticated;

create table if not exists public.yay_display_pairings (
  id uuid primary key default gen_random_uuid(),
  pair_code text not null unique
    check (pair_code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  display_user_id uuid not null,
  room_id uuid null references public.yay_rooms(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '5 minutes')
);

create index if not exists idx_yay_display_pairings_display_user
  on public.yay_display_pairings (display_user_id);

create index if not exists idx_yay_display_pairings_expires_at
  on public.yay_display_pairings (expires_at);

alter table public.yay_display_pairings enable row level security;
revoke all on public.yay_display_pairings from public, anon, authenticated;

create or replace function public.yay_set_room_lock_v5(
  p_room_id uuid,
  p_locked boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null or p_locked is null then
    raise exception 'Invalid room lock details';
  end if;
  perform public.yay_set_v4_write();
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now()
    for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may lock or unlock this room';
  end if;
  update public.yay_rooms
    set locked = p_locked
    where id = p_room_id;
end;
$$;

create or replace function public.yay_kick_member_v5(
  p_room_id uuid,
  p_member_id uuid
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null or p_member_id is null then
    raise exception 'Invalid member removal request';
  end if;
  if p_member_id = auth.uid() then
    raise exception 'The host cannot remove themselves';
  end if;
  perform public.yay_set_v4_write();
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now()
    for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may remove a member';
  end if;
  insert into public.yay_kicked_members (room_id, user_id)
    values (p_room_id, p_member_id)
    on conflict (room_id, user_id) do update set kicked_at = now();
  delete from public.yay_members
    where room_id = p_room_id and user_id = p_member_id;
end;
$$;

create or replace function public.yay_create_display_pairing_v5(
  p_pair_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pairing public.yay_display_pairings;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_pair_code is null or p_pair_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid pairing code';
  end if;
  -- Purge expired rows opportunistically before checking limits.
  delete from public.yay_display_pairings where expires_at <= now();
  -- Remove any previous pending pairing for this display identity.
  delete from public.yay_display_pairings
    where display_user_id = auth.uid() and status = 'pending';
  insert into public.yay_display_pairings (pair_code, display_user_id, status, expires_at)
    values (p_pair_code, auth.uid(), 'pending', now() + interval '5 minutes')
    returning * into v_pairing;
  return jsonb_build_object(
    'pairCode', v_pairing.pair_code,
    'status', v_pairing.status,
    'expiresAt', extract(epoch from v_pairing.expires_at) * 1000
  );
end;
$$;

create or replace function public.yay_approve_display_pairing_v5(
  p_room_id uuid,
  p_pair_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_pairing public.yay_display_pairings;
  v_spectators integer;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null or p_pair_code is null or p_pair_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid pairing approval details';
  end if;
  perform public.yay_set_v4_write();
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now()
    for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may pair a display';
  end if;
  select * into v_pairing
    from public.yay_display_pairings
    where pair_code = p_pair_code and status = 'pending' and expires_at > now()
    for update;
  if not found then
    raise exception 'Pairing code not found or expired';
  end if;
  select count(*) into v_spectators
    from public.yay_members
    where room_id = p_room_id and role = 'spectator' and user_id <> v_pairing.display_user_id;
  if v_spectators >= 20 then
    raise exception 'This room has reached its spectator and display limit';
  end if;
  perform set_config('yayplay.allow_display_pair', '1', true);
  insert into public.yay_members (
    room_id, user_id, name, color, role, requested_role, connected,
    disconnected_at, display_only, avatar_id
  ) values (
    p_room_id, v_pairing.display_user_id, 'Shared display', '#00A492',
    'spectator', 'spectator', true, null, true, '08-star'
  ) on conflict (room_id, user_id) do update set
    display_only = true,
    role = 'spectator',
    requested_role = 'spectator',
    connected = true,
    disconnected_at = null;
  update public.yay_display_pairings
    set room_id = p_room_id, status = 'approved'
    where id = v_pairing.id;
  return jsonb_build_object(
    'paired', true,
    'pairCode', v_pairing.pair_code,
    'displayUserId', v_pairing.display_user_id
  );
end;
$$;

create or replace function public.yay_check_display_pairing_v5(
  p_pair_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pairing public.yay_display_pairings;
  v_room public.yay_rooms;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_pair_code is null or p_pair_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid pairing code';
  end if;
  select * into v_pairing
    from public.yay_display_pairings
    where pair_code = p_pair_code and display_user_id = auth.uid();
  if not found or v_pairing.expires_at <= now() then
    return jsonb_build_object('status', 'expired');
  end if;
  if v_pairing.status <> 'approved' or v_pairing.room_id is null then
    return jsonb_build_object('status', 'pending');
  end if;
  select * into v_room
    from public.yay_rooms
    where id = v_pairing.room_id and expires_at > now();
  if not found then
    return jsonb_build_object('status', 'expired');
  end if;
  return jsonb_build_object(
    'status', 'approved',
    'roomId', v_room.id,
    'roomCode', v_room.code,
    'contractVersion', v_room.contract_version
  );
end;
$$;

create or replace function public.yay_enforce_room_lock_and_kick() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_locked boolean;
begin
  if coalesce(current_setting('yayplay.allow_display_pair', true), '') = '1' then
    return new;
  end if;
  if exists (
    select 1 from public.yay_kicked_members
    where room_id = new.room_id and user_id = new.user_id
  ) then
    raise exception 'You were removed from this room by the host';
  end if;
  select locked into v_locked from public.yay_rooms where id = new.room_id;
  if v_locked is true and new.user_id <> (select host_id from public.yay_rooms where id = new.room_id) then
    raise exception 'This room is locked by the host';
  end if;
  return new;
end;
$$;

drop trigger if exists yay_enforce_room_lock_and_kick_trg on public.yay_members;
create trigger yay_enforce_room_lock_and_kick_trg
  before insert on public.yay_members
  for each row execute function public.yay_enforce_room_lock_and_kick();

revoke all on function public.yay_set_room_lock_v5(uuid, boolean) from public, anon;
revoke all on function public.yay_kick_member_v5(uuid, uuid) from public, anon;
revoke all on function public.yay_create_display_pairing_v5(text) from public, anon;
revoke all on function public.yay_approve_display_pairing_v5(uuid, text) from public, anon;
revoke all on function public.yay_check_display_pairing_v5(text) from public, anon;

grant execute on function public.yay_set_room_lock_v5(uuid, boolean) to authenticated;
grant execute on function public.yay_kick_member_v5(uuid, uuid) to authenticated;
grant execute on function public.yay_create_display_pairing_v5(text) to authenticated;
grant execute on function public.yay_approve_display_pairing_v5(uuid, text) to authenticated;
grant execute on function public.yay_check_display_pairing_v5(text) to authenticated;
