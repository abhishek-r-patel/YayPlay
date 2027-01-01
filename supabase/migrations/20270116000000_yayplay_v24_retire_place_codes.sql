begin;

do $$
begin
  if current_setting('yayplay.retire_place_codes', true)
      is distinct from 'confirmed-old-clients-retired' then
    raise exception 'Set yayplay.retire_place_codes to confirmed-old-clients-retired only after old clients retire';
  end if;
  if to_regclass('public.yay_seat_claims') is null
      or to_regprocedure('public.yay_answer_seat_claim_v23(uuid,uuid,boolean)') is null then
    raise exception 'Apply v23 seat claims before retiring place codes';
  end if;
end;
$$;

create function public.yay_join_room_v24(
  p_code text, p_name text, p_color text, p_role text, p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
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
  if not exists (select 1 from public.yay_identities where user_id = auth.uid()) then
    raise exception 'Unregistered identity';
  end if;
  v_name := public.yay_trim_name(p_name);
  if p_code is null or p_name is null or p_color is null or p_role is null or p_avatar_id is null
      or p_code !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'
      or char_length(v_name) not between 1 and 24
      or p_color !~ '^#[0-9A-Fa-f]{6}$'
      or p_role not in ('player', 'spectator')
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
  if exists (select 1 from public.yay_members
      where auth.uid() = any(coalesce(recovery_lineage, '{}'::uuid[]))) then
    raise exception 'Your place moved to another phone';
  end if;
  select * into v_room from public.yay_rooms
   where code = p_code and expires_at > now() and contract_version = 4 for update;
  if not found then raise exception 'Room not found, expired or using another contract'; end if;
  if v_room.host_id = auth.uid() then raise exception 'Use the host player-seat controls'; end if;
  perform public.yay_reconcile_members(v_room.id);
  select * into v_member from public.yay_members where room_id = v_room.id and user_id = auth.uid();
  if found then
    if v_member.display_only then raise exception 'A display cannot change to player or spectator'; end if;
    if v_member.disqualified then raise exception 'This seat is disqualified for the match'; end if;
    update public.yay_members set connected = true, disconnected_at = null, left_at = null
     where room_id = v_room.id and user_id = auth.uid();
    return jsonb_build_object(
      'id', v_room.id, 'code', v_room.code, 'contractVersion', 4,
      'playerId', v_member.user_id, 'name', v_member.name, 'color', v_member.color,
      'avatarId', v_member.avatar_id, 'role', v_member.role,
      'requestedRole', v_member.requested_role
    );
  end if;
  v_role := 'spectator';
  if p_role = 'player' and v_room.phase = 'lobby'
      and (select count(*) from public.yay_members where room_id = v_room.id and role = 'player') < 10
      and not exists (
        select 1 from public.yay_members
         where room_id = v_room.id and role = 'spectator'
           and requested_role = 'player' and connected
      ) then
    v_role := 'player';
  elsif (select count(*) from public.yay_members where room_id = v_room.id and role = 'spectator') >= 20 then
    raise exception 'The spectator room is full';
  end if;
  insert into public.yay_members(
    room_id, user_id, name, color, role, requested_role, display_only, avatar_id,
    connected, disconnected_at
  ) values (
    v_room.id, auth.uid(), v_name, p_color, v_role, p_role, false, p_avatar_id, true, null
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
    'requestedRole', v_member.requested_role
  );
end;
$$;

create or replace function public.yay_join_room_v23(
  p_code text, p_name text, p_color text, p_role text, p_avatar_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_room public.yay_rooms; v_result jsonb;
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
   where code = p_code and expires_at > now() and contract_version in (2, 4);
  if not found then raise exception 'Room not found or expired'; end if;
  if v_room.contract_version = 2 then
    v_result := public.yay_join_room_v2(p_code, p_name, p_color, p_role);
    perform 1 from public.yay_rooms where id = (v_result->>'id')::uuid for update;
    if exists (select 1 from public.yay_members
      where room_id = (v_result->>'id')::uuid and user_id = auth.uid() and disqualified) then
      raise exception 'This seat is disqualified for the match';
    end if;
    update public.yay_members set connected = true, disconnected_at = null, left_at = null
     where room_id = (v_result->>'id')::uuid and user_id = auth.uid();
  else
    v_result := public.yay_join_room_v24(p_code, p_name, p_color, p_role, p_avatar_id);
  end if;
  return v_result - 'recoveryCode';
end;
$$;

revoke all on function
  public.yay_recover_player_v3(text, text, text),
  public.yay_recover_player_v4(text, text, text),
  public.yay_join_room_v2(text, text, text, text),
  public.yay_join_room_v2_legacy(text, text, text, text),
  public.yay_join_room_v3(text, text, text, text, text),
  public.yay_join_room_v4(text, text, text, text, text, text),
  public.yay_join_room_v3_legacy(text, text, text, text, text),
  public.yay_join_room_v4_legacy(text, text, text, text, text, text),
  public.yay_join_room_v24(text, text, text, text, text)
from public, anon, authenticated;

update public.yay_members set recovery_verifier = null where recovery_verifier is not null;

-- An old request already in flight must not recreate a retired verifier.
alter table public.yay_members
  add constraint yay_no_place_code_verifier_v24 check (recovery_verifier is null);

revoke all on function public.yay_join_room_v23(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.yay_join_room_v23(text, text, text, text, text)
  to authenticated;

comment on function public.yay_join_room_v23(text, text, text, text, text)
  is 'Code-free room join; use host-approved v23 seat claims for returning players.';

commit;
