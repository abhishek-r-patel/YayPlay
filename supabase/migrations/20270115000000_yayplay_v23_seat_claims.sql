-- Cross-device seat recovery with host approval. Seat snapshots remain private
-- to these security-definer RPCs so a moved or deleted seat still has a status.

create table public.yay_seat_claims (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.yay_rooms(id) on delete cascade,
  asking_user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null,
  seat_name text not null,
  seat_color text not null,
  seat_avatar_id text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'refused', 'cancelled', 'expired')),
  reason text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '3 minutes')
);

create unique index yay_seat_claims_one_pending_per_asker
  on public.yay_seat_claims(asking_user_id) where status = 'pending';
create index yay_seat_claims_pending_room
  on public.yay_seat_claims(room_id, created_at) where status = 'pending';

alter table public.yay_seat_claims enable row level security;
revoke all on public.yay_seat_claims from public, anon, authenticated;

create function public.yay_expire_seat_claims_v23() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Expiration scans all rooms, so serialize it before taking a room lock.
  perform pg_advisory_xact_lock(hashtextextended('yayplay.seat_claims.expiry', 23));
  update public.yay_seat_claims
     set status = 'expired', reason = 'This request timed out.'
   where status = 'pending'
     and (expires_at <= now() or not exists (
       select 1 from public.yay_rooms r
        where r.id = yay_seat_claims.room_id and r.expires_at > now()
     ));
end;
$$;

create function public.yay_seat_claim_json_v23(p_claim_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_claim public.yay_seat_claims;
  v_room public.yay_rooms;
  v_member public.yay_members;
  v_json jsonb;
begin
  select * into v_claim from public.yay_seat_claims where id = p_claim_id;
  if not found then raise exception 'Seat request not found'; end if;
  select * into v_room from public.yay_rooms where id = v_claim.room_id;
  if v_claim.status = 'approved' and v_room.expires_at <= now() then
    update public.yay_seat_claims
       set status = 'expired', reason = 'The room has closed.'
     where id = v_claim.id and status = 'approved';
    v_claim.status := 'expired';
    v_claim.reason := 'The room has closed.';
  elsif v_claim.status = 'approved' then
    select * into v_member from public.yay_members
     where room_id = v_claim.room_id and user_id = v_claim.asking_user_id
       and (recovered_from = v_claim.player_id
         or v_claim.player_id = any(coalesce(recovery_lineage, '{}'::uuid[])));
    if not found then
      update public.yay_seat_claims
         set status = 'cancelled', reason = 'This seat has since moved to another phone.'
       where id = v_claim.id and status = 'approved';
      v_claim.status := 'cancelled';
      v_claim.reason := 'This seat has since moved to another phone.';
    end if;
  end if;
  v_json := jsonb_build_object(
    'id', v_claim.id,
    'roomCode', coalesce(v_room.code, ''),
    'playerId', v_claim.player_id,
    'name', v_claim.seat_name,
    'color', v_claim.seat_color,
    'avatarId', v_claim.seat_avatar_id,
    'status', v_claim.status,
    'expiresAt', floor(extract(epoch from v_claim.expires_at) * 1000)::bigint
  );
  if v_claim.reason is not null then
    v_json := v_json || jsonb_build_object('reason', v_claim.reason);
  end if;
  if v_claim.status = 'approved' then
    v_json := v_json || jsonb_build_object('result', jsonb_build_object(
      'room', jsonb_build_object(
        'id', v_room.id, 'code', v_room.code, 'contractVersion', v_room.contract_version
      ),
      'participant', jsonb_build_object(
        'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
        'avatarId', v_member.avatar_id, 'roomCode', v_room.code,
        'contractVersion', v_room.contract_version
      ),
      'role', v_member.role,
      'requestedRole', v_member.requested_role
    ));
  end if;
  return v_json;
end;
$$;

create function public.yay_claim_identity_v23() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
end;
$$;

create function public.yay_host_identity_v23() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
end;
$$;

create function public.yay_block_recovered_identity_insert_v23() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.yay_members m
     where m.user_id <> new.user_id
       and new.user_id = any(coalesce(m.recovery_lineage, '{}'::uuid[]))
  ) then
    raise exception 'Your place moved to another phone';
  end if;
  return new;
end;
$$;

create trigger yay_block_recovered_identity_insert_v23
before insert on public.yay_members
for each row execute function public.yay_block_recovered_identity_insert_v23();

alter function public.yay_join_room_v2(text, text, text, text)
  rename to yay_join_room_v2_legacy;
alter function public.yay_join_room_v3(text, text, text, text, text)
  rename to yay_join_room_v3_legacy;
alter function public.yay_join_room_v4(text, text, text, text, text, text)
  rename to yay_join_room_v4_legacy;

revoke all on function public.yay_join_room_v2_legacy(text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.yay_join_room_v3_legacy(text, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.yay_join_room_v4_legacy(text, text, text, text, text, text)
  from public, anon, authenticated;

create function public.yay_join_room_v2(
  p_code text, p_name text, p_color text, p_role text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_result jsonb; v_room_id uuid;
begin
  v_result := public.yay_join_room_v2_legacy(p_code, p_name, p_color, p_role);
  v_room_id := (v_result->>'id')::uuid;
  perform 1 from public.yay_rooms where id = v_room_id for update;
  if exists (select 1 from public.yay_members
      where room_id = v_room_id and user_id = auth.uid() and disqualified) then
    raise exception 'This seat is disqualified for the match';
  end if;
  update public.yay_members set connected = true, disconnected_at = null, left_at = null
   where room_id = v_room_id and user_id = auth.uid();
  return v_result;
end;
$$;

create function public.yay_join_room_v3(
  p_code text, p_name text, p_color text, p_role text, p_recovery_code text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_result jsonb; v_room_id uuid;
begin
  v_result := public.yay_join_room_v3_legacy(p_code, p_name, p_color, p_role, p_recovery_code);
  v_room_id := (v_result->>'id')::uuid;
  perform 1 from public.yay_rooms where id = v_room_id for update;
  update public.yay_members set connected = true, disconnected_at = null, left_at = null
   where room_id = v_room_id and user_id = auth.uid();
  return v_result;
end;
$$;

create function public.yay_join_room_v4(
  p_code text, p_name text, p_color text, p_role text, p_recovery_code text, p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_result jsonb; v_room_id uuid;
begin
  v_result := public.yay_join_room_v4_legacy(
    p_code, p_name, p_color, p_role, p_recovery_code, p_avatar_id
  );
  v_room_id := (v_result->>'id')::uuid;
  perform 1 from public.yay_rooms where id = v_room_id for update;
  update public.yay_members set connected = true, disconnected_at = null, left_at = null
   where room_id = v_room_id and user_id = auth.uid();
  return v_result;
end;
$$;

create function public.yay_away_seats_v23(p_code text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms;
begin
  perform public.yay_claim_identity_v23();
  perform public.yay_expire_seat_claims_v23();
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then
    raise exception 'Invalid room code';
  end if;
  select * into v_room from public.yay_rooms
   where code = p_code and expires_at > now() and contract_version in (2, 4);
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.host_id = auth.uid() or exists (
    select 1 from public.yay_members where room_id = v_room.id and user_id = auth.uid()
  ) then
    raise exception 'This session already belongs to the room';
  end if;
  if exists (select 1 from public.yay_kicked_members
      where room_id = v_room.id and user_id = auth.uid()) then
    raise exception 'You were removed from this room by the host';
  end if;
  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', v_room.contract_version
    ),
    'seats', coalesce((
      select jsonb_agg(jsonb_build_object(
        'playerId', m.user_id, 'name', m.name, 'color', m.color, 'avatarId', m.avatar_id
      ) order by m.name, m.user_id)
      from public.yay_members m
      where m.room_id = v_room.id and not m.connected
        and m.requested_role = 'player' and not m.display_only and not m.disqualified
        and m.left_at is null and m.user_id <> v_room.host_id
        and not exists (select 1 from public.yay_kicked_members k
          where k.room_id = m.room_id and k.user_id = m.user_id)
    ), '[]'::jsonb)
  );
end;
$$;

create function public.yay_request_seat_v23(p_code text, p_player_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_member public.yay_members;
  v_claim public.yay_seat_claims;
begin
  perform public.yay_claim_identity_v23();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  perform public.yay_expire_seat_claims_v23();
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' or p_player_id is null then
    raise exception 'Invalid seat request';
  end if;
  select * into v_room from public.yay_rooms
   where code = p_code and expires_at > now() and contract_version in (2, 4) for update;
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.host_id = auth.uid() or exists (
    select 1 from public.yay_members where room_id = v_room.id and user_id = auth.uid()
  ) then
    raise exception 'This session already belongs to the room';
  end if;
  if exists (select 1 from public.yay_kicked_members
      where room_id = v_room.id and user_id = auth.uid()) then
    raise exception 'You were removed from this room by the host';
  end if;
  if exists (select 1 from public.yay_members
      where auth.uid() = any(coalesce(recovery_lineage, '{}'::uuid[]))) then
    raise exception 'This identity has already moved from another seat';
  end if;
  select * into v_member from public.yay_members m
   where m.room_id = v_room.id and m.user_id = p_player_id
     and not m.connected and m.requested_role = 'player' and not m.display_only
     and not m.disqualified and m.left_at is null and m.user_id <> v_room.host_id
     and not exists (select 1 from public.yay_kicked_members k
       where k.room_id = m.room_id and k.user_id = m.user_id);
  if not found then raise exception 'That seat is no longer available'; end if;
  select * into v_claim from public.yay_seat_claims
   where asking_user_id = auth.uid() and status = 'pending';
  if found then
    if v_claim.room_id = v_room.id and v_claim.player_id = p_player_id then
      return public.yay_seat_claim_json_v23(v_claim.id);
    end if;
    raise exception 'You already have a pending seat request';
  end if;
  if exists (select 1 from public.yay_members where user_id = auth.uid()) then
    raise exception 'This session already has a seat';
  end if;
  if (select count(*) from public.yay_seat_claims
      where room_id = v_room.id and status = 'pending') >= 3 then
    raise exception 'This room already has three pending seat requests';
  end if;
  if (select count(*) from public.yay_seat_claims
      where room_id = v_room.id and asking_user_id = auth.uid() and status = 'refused') >= 2 then
    raise exception 'The host has declined two requests from this phone';
  end if;
  insert into public.yay_seat_claims(
    room_id, asking_user_id, player_id, seat_name, seat_color, seat_avatar_id
  ) values (
    v_room.id, auth.uid(), v_member.user_id, v_member.name, v_member.color, v_member.avatar_id
  ) returning * into v_claim;
  return public.yay_seat_claim_json_v23(v_claim.id);
end;
$$;

create function public.yay_check_seat_claim_v23(p_claim_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claim public.yay_seat_claims;
  v_room public.yay_rooms;
begin
  perform public.yay_claim_identity_v23();
  if p_claim_id is null then raise exception 'Invalid seat request ID'; end if;
  select * into v_claim from public.yay_seat_claims
   where id = p_claim_id and asking_user_id = auth.uid();
  if not found then raise exception 'Seat request not found or not authorized'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  perform public.yay_expire_seat_claims_v23();
  select * into v_room from public.yay_rooms where id = v_claim.room_id for update;
  select * into v_claim from public.yay_seat_claims
   where id = p_claim_id and asking_user_id = auth.uid() for update;
  if v_claim.status = 'pending' and (not found or v_room.expires_at <= now()) then
    update public.yay_seat_claims set status = 'expired', reason = 'The room has closed.'
     where id = v_claim.id;
  end if;
  if v_claim.status = 'pending' and (
    exists (select 1 from public.yay_members where user_id = auth.uid())
    or exists (select 1 from public.yay_members
      where auth.uid() = any(coalesce(recovery_lineage, '{}'::uuid[])))
  ) then
    update public.yay_seat_claims set status = 'cancelled',
      reason = 'This phone joined a different seat.'
     where id = v_claim.id;
  end if;
  return public.yay_seat_claim_json_v23(v_claim.id);
end;
$$;

create function public.yay_cancel_seat_claim_v23(p_claim_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_claim public.yay_seat_claims;
begin
  perform public.yay_claim_identity_v23();
  if p_claim_id is null then raise exception 'Invalid seat request ID'; end if;
  select * into v_claim from public.yay_seat_claims
   where id = p_claim_id and asking_user_id = auth.uid();
  if not found then raise exception 'Seat request not found or not authorized'; end if;
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  perform public.yay_expire_seat_claims_v23();
  perform 1 from public.yay_rooms where id = v_claim.room_id for update;
  select * into v_claim from public.yay_seat_claims
   where id = p_claim_id and asking_user_id = auth.uid() for update;
  if v_claim.status = 'pending' then
    update public.yay_seat_claims set status = 'cancelled', reason = 'Cancelled by the player.'
     where id = v_claim.id;
  end if;
  return public.yay_seat_claim_json_v23(v_claim.id);
end;
$$;

create function public.yay_seat_requests_v23(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_claim_id uuid; v_result jsonb := '[]'::jsonb;
begin
  perform public.yay_host_identity_v23();
  if p_room_id is null then raise exception 'Invalid room ID'; end if;
  select * into v_room from public.yay_rooms
   where id = p_room_id and expires_at > now() and contract_version in (2, 4);
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may view seat requests';
  end if;
  perform public.yay_expire_seat_claims_v23();
  select * into v_room from public.yay_rooms
   where id = p_room_id and expires_at > now() and contract_version in (2, 4) for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may view seat requests';
  end if;
  for v_claim_id in
    select id from public.yay_seat_claims
     where room_id = p_room_id and status = 'pending' order by created_at, id
  loop
    v_result := v_result || jsonb_build_array(public.yay_seat_claim_json_v23(v_claim_id));
  end loop;
  return v_result;
end;
$$;

create function public.yay_answer_seat_claim_v23(
  p_room_id uuid, p_claim_id uuid, p_allow boolean
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_claim public.yay_seat_claims;
  v_room public.yay_rooms;
  v_member public.yay_members;
begin
  perform public.yay_host_identity_v23();
  if p_room_id is null or p_claim_id is null or p_allow is null then
    raise exception 'Invalid seat request answer';
  end if;
  select * into v_claim from public.yay_seat_claims where id = p_claim_id;
  if not found or v_claim.room_id <> p_room_id then
    raise exception 'Seat request not found in this room';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_claim.asking_user_id::text, 1));
  perform public.yay_expire_seat_claims_v23();
  select * into v_room from public.yay_rooms
   where id = p_room_id and expires_at > now() and contract_version in (2, 4) for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may answer this seat request';
  end if;
  select * into v_claim from public.yay_seat_claims where id = p_claim_id for update;
  if v_claim.status <> 'pending' then
    return public.yay_seat_claim_json_v23(v_claim.id);
  end if;
  if exists (select 1 from public.yay_members where user_id = v_claim.asking_user_id)
      or exists (select 1 from public.yay_members
        where v_claim.asking_user_id = any(coalesce(recovery_lineage, '{}'::uuid[])))
      or exists (select 1 from public.yay_kicked_members
        where room_id = p_room_id and user_id = v_claim.asking_user_id) then
    update public.yay_seat_claims set status = 'cancelled',
      reason = 'This phone joined a different seat.'
     where id = v_claim.id;
    return public.yay_seat_claim_json_v23(v_claim.id);
  end if;
  select * into v_member from public.yay_members
   where room_id = p_room_id and user_id = v_claim.player_id for update;
  if not found or v_member.connected or v_member.requested_role <> 'player'
      or v_member.display_only or v_member.disqualified or v_member.left_at is not null
      or v_member.user_id = v_room.host_id
      or exists (select 1 from public.yay_kicked_members
        where room_id = p_room_id and user_id = v_claim.player_id) then
    update public.yay_seat_claims set status = 'cancelled',
      reason = 'That player is no longer away from the room.'
     where id = v_claim.id;
    return public.yay_seat_claim_json_v23(v_claim.id);
  end if;
  if not p_allow then
    update public.yay_seat_claims set status = 'refused',
      reason = 'The host declined this request.'
     where id = v_claim.id;
    return public.yay_seat_claim_json_v23(v_claim.id);
  end if;
  perform public.yay_set_v2_write();
  if v_room.contract_version = 4 then perform public.yay_set_v4_write(); end if;
  update public.yay_members set
    user_id = v_claim.asking_user_id,
    recovered_from = v_member.user_id,
    recovery_lineage = coalesce(v_member.recovery_lineage, '{}'::uuid[]) || array[v_member.user_id]::uuid[],
    connected = false,
    disconnected_at = now(),
    left_at = null,
    recovery_verifier = null
   where room_id = p_room_id and user_id = v_member.user_id;
  update public.yay_seat_claims set status = 'approved', reason = null
   where id = v_claim.id;
  update public.yay_seat_claims set status = 'cancelled',
    reason = 'Another player claimed this seat first.'
   where room_id = p_room_id and player_id = v_claim.player_id
     and status = 'pending' and id <> v_claim.id;
  return public.yay_seat_claim_json_v23(v_claim.id);
end;
$$;

revoke all on function
  public.yay_expire_seat_claims_v23(),
  public.yay_seat_claim_json_v23(uuid),
  public.yay_claim_identity_v23(),
  public.yay_host_identity_v23(),
  public.yay_block_recovered_identity_insert_v23(),
  public.yay_away_seats_v23(text),
  public.yay_request_seat_v23(text, uuid),
  public.yay_check_seat_claim_v23(uuid),
  public.yay_cancel_seat_claim_v23(uuid),
  public.yay_seat_requests_v23(uuid),
  public.yay_answer_seat_claim_v23(uuid, uuid, boolean)
from public, anon, authenticated;

revoke all on function
  public.yay_join_room_v2(text, text, text, text),
  public.yay_join_room_v3(text, text, text, text, text),
  public.yay_join_room_v4(text, text, text, text, text, text)
from public, anon, authenticated;

create function public.yay_join_room_v23(
  p_code text, p_name text, p_color text, p_role text, p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_result jsonb;
  v_recovery_code text;
  v_recovered_from uuid;
begin
  perform public.yay_claim_identity_v23();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 1));
  perform public.yay_expire_seat_claims_v23();
  if p_code is null or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or p_role is null or p_role not in ('player', 'spectator') then
    raise exception 'Invalid join details';
  end if;
  if exists (select 1 from public.yay_members
      where auth.uid() = any(coalesce(recovery_lineage, '{}'::uuid[]))) then
    raise exception 'Your place moved to another phone';
  end if;
  select * into v_room from public.yay_rooms
   where code = p_code and expires_at > now() and contract_version in (2, 4) for update;
  if not found then raise exception 'Room not found or expired'; end if;
  select recovered_from into v_recovered_from from public.yay_members
   where room_id = v_room.id and user_id = auth.uid();
  v_recovery_code := (
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789',
      (get_byte(uuid_send(gen_random_uuid()), n - 1) % 31) + 1, 1), '' order by n)
      from generate_series(1, 8) as n
  );
  if v_room.contract_version = 2 then
    v_result := public.yay_join_room_v3(p_code, p_name, p_color, p_role, v_recovery_code);
  else
    v_result := public.yay_join_room_v4(
      p_code, p_name, p_color, p_role, v_recovery_code, p_avatar_id
    );
  end if;
  if v_recovered_from is not null then
    update public.yay_members set recovered_from = v_recovered_from
     where room_id = v_room.id and user_id = auth.uid();
  end if;
  return v_result - 'recoveryCode';
end;
$$;

revoke all on function public.yay_join_room_v23(text, text, text, text, text)
  from public, anon, authenticated;

grant execute on function
  public.yay_away_seats_v23(text),
  public.yay_request_seat_v23(text, uuid),
  public.yay_check_seat_claim_v23(uuid),
  public.yay_cancel_seat_claim_v23(uuid),
  public.yay_join_room_v23(text, text, text, text, text),
  public.yay_seat_requests_v23(uuid),
  public.yay_answer_seat_claim_v23(uuid, uuid, boolean)
to authenticated;

grant execute on function
  public.yay_join_room_v2(text, text, text, text),
  public.yay_join_room_v3(text, text, text, text, text),
  public.yay_join_room_v4(text, text, text, text, text, text)
to authenticated;
