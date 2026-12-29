-- YayPlay Platform v6 — P09 Same-Host Recovery Checkpoints
-- LOCAL DRAFT — do not apply to hosted DB without explicit approval.

create table if not exists public.yay_checkpoints (
  room_id uuid primary key references public.yay_rooms(id) on delete cascade,
  host_user_id uuid not null,
  host_generation integer not null default 1 check (host_generation >= 1),
  version integer not null check (version >= 0),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.yay_checkpoints enable row level security;
revoke all on public.yay_checkpoints from public, anon, authenticated;

create or replace function public.yay_save_checkpoint_v6(
  p_room_id uuid,
  p_host_generation integer,
  p_version integer,
  p_payload jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_existing public.yay_checkpoints;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null or p_host_generation is null or p_host_generation < 1
      or p_version is null or p_version < 0 or p_payload is null then
    raise exception 'Invalid checkpoint details';
  end if;
  if octet_length(p_payload::text) > 65536 then
    raise exception 'Checkpoint payload exceeds maximum allowed size';
  end if;
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now()
    for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may save a checkpoint';
  end if;
  select * into v_existing
    from public.yay_checkpoints
    where room_id = p_room_id
    for update;
  if found then
    if p_host_generation < v_existing.host_generation then
      raise exception 'Stale host generation cannot overwrite checkpoint';
    end if;
    if p_host_generation = v_existing.host_generation and p_version < v_existing.version then
      raise exception 'Stale checkpoint version rejected';
    end if;
  end if;
  insert into public.yay_checkpoints (room_id, host_user_id, host_generation, version, payload, updated_at)
    values (p_room_id, auth.uid(), p_host_generation, p_version, p_payload, now())
    on conflict (room_id) do update set
      host_generation = excluded.host_generation,
      version = excluded.version,
      payload = excluded.payload,
      updated_at = now();
  return jsonb_build_object(
    'saved', true,
    'hostGeneration', p_host_generation,
    'version', p_version
  );
end;
$$;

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
    return jsonb_build_object('status', 'none', 'roomCode', v_room.code);
  end if;
  return jsonb_build_object(
    'status', 'found',
    'roomId', v_room.id,
    'roomCode', v_room.code,
    'hostGeneration', v_cp.host_generation,
    'version', v_cp.version,
    'payload', v_cp.payload,
    'updatedAt', extract(epoch from v_cp.updated_at) * 1000
  );
end;
$$;

create or replace function public.yay_claim_host_generation_v6(
  p_room_id uuid
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
  v_next_gen integer;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null then
    raise exception 'Invalid room ID';
  end if;
  select * into v_room
    from public.yay_rooms
    where id = p_room_id and expires_at > now()
    for update;
  if not found or v_room.host_id <> auth.uid() then
    raise exception 'Only the active room host may claim a new generation';
  end if;
  update public.yay_checkpoints
    set host_generation = host_generation + 1,
        updated_at = now()
    where room_id = p_room_id and host_user_id = auth.uid()
    returning host_generation into v_next_gen;
  if v_next_gen is null then
    raise exception 'No checkpoint available to claim';
  end if;
  return jsonb_build_object('hostGeneration', v_next_gen);
end;
$$;

create or replace function public.yay_clear_checkpoint_v6(
  p_room_id uuid
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_room public.yay_rooms;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false) is not true then
    raise exception 'Anonymous authentication required';
  end if;
  if p_room_id is null then
    return;
  end if;
  select * into v_room
    from public.yay_rooms
    where id = p_room_id;
  if found and v_room.host_id <> auth.uid() then
    raise exception 'Only the room host may clear this checkpoint';
  end if;
  delete from public.yay_checkpoints
    where room_id = p_room_id and host_user_id = auth.uid();
end;
$$;

revoke all on function public.yay_save_checkpoint_v6(uuid, integer, integer, jsonb) from public, anon;
revoke all on function public.yay_load_checkpoint_v6(uuid) from public, anon;
revoke all on function public.yay_claim_host_generation_v6(uuid) from public, anon;
revoke all on function public.yay_clear_checkpoint_v6(uuid) from public, anon;

grant execute on function public.yay_save_checkpoint_v6(uuid, integer, integer, jsonb) to authenticated;
grant execute on function public.yay_load_checkpoint_v6(uuid) to authenticated;
grant execute on function public.yay_claim_host_generation_v6(uuid) to authenticated;
grant execute on function public.yay_clear_checkpoint_v6(uuid) to authenticated;
