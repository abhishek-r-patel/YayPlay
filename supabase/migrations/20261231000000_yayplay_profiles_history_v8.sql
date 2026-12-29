-- YayPlay v8 DRAFT migration: Optional Profiles (P10), Personal History (P11),
-- and Opt-in Public Hall of Fame (P12).
-- STATUS: LOCAL DRAFT ONLY. NOT APPROVED OR APPLIED TO ANY HOSTED DATABASE.
-- Review RLS, retention, OAuth/email sender limits, and rollback before applying.

-- 1. Optional player profiles (non-anonymous authenticated identities only)
create table if not exists public.yay_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  alias text not null check (char_length(trim(alias)) between 1 and 24),
  color text not null default '#18d9c4',
  avatar_id text not null default '08-star',
  leaderboard_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.yay_profiles enable row level security;

create policy "yay_profiles_owner_select"
  on public.yay_profiles for select
  using (auth.uid() = user_id);

create policy "yay_profiles_owner_insert"
  on public.yay_profiles for insert
  with check (
    auth.uid() = user_id
    and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
  );

create policy "yay_profiles_owner_update"
  on public.yay_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "yay_profiles_owner_delete"
  on public.yay_profiles for delete
  using (auth.uid() = user_id);

-- 2. Personal match history (owner-only, soft-delete blocks re-import)
create table if not exists public.yay_personal_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  room_key text not null,
  game_id text not null,
  match_key text not null,
  rank integer not null check (rank >= 1),
  is_winner boolean not null default false,
  cards_remaining integer check (cards_remaining is null or cards_remaining >= 0),
  score integer,
  played_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (user_id, match_key)
);

create index if not exists yay_personal_results_user_played_idx
  on public.yay_personal_results (user_id, played_at desc)
  where deleted_at is null;

alter table public.yay_personal_results enable row level security;

create policy "yay_personal_results_owner_select"
  on public.yay_personal_results for select
  using (auth.uid() = user_id and deleted_at is null);

create policy "yay_personal_results_owner_update_delete"
  on public.yay_personal_results for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Public Hall of Fame (published by default unless host opts out at room setup)
-- Never stores guest names, guest counts, room codes, hands, or account emails/IDs.
-- Guest-only matches are excluded.
create table if not exists public.yay_public_results (
  id uuid primary key default gen_random_uuid(),
  match_key text not null,
  game_id text not null,
  alias text not null check (char_length(trim(alias)) between 1 and 24),
  color text not null default '#18d9c4',
  avatar_id text not null default '08-star',
  rank integer not null check (rank >= 1),
  is_winner boolean not null default false,
  score integer,
  personal_result_id uuid references public.yay_personal_results (id) on delete cascade,
  completed_at timestamptz not null default now()
);

create index if not exists yay_public_results_game_completed_idx
  on public.yay_public_results (game_id, completed_at desc);

create index if not exists yay_public_results_personal_result_idx
  on public.yay_public_results (personal_result_id)
  where personal_result_id is not null;

alter table public.yay_public_results enable row level security;

create policy "yay_public_results_read_all"
  on public.yay_public_results for select
  using (true);

-- Explicit server-only writes via reviewed RPCs in a follow-up step before rollout.
revoke insert, update, delete on public.yay_public_results from anon, authenticated;

-- Atomic P11 deletion: soft-deletes the owner's personal result (blocking re-import)
-- AND removes the linked public Hall of Fame row in one transaction.
create or replace function public.yay_delete_personal_result(p_result_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.yay_personal_results
  set deleted_at = now()
  where id = p_result_id
    and user_id = v_user_id
    and deleted_at is null;

  if not found then
    raise exception 'Result not found';
  end if;

  delete from public.yay_public_results
  where personal_result_id = p_result_id;
end;
$$;

revoke all on function public.yay_delete_personal_result(uuid) from public;
grant execute on function public.yay_delete_personal_result(uuid) to authenticated;

-- 4. P11.7 Minimal aggregate app audit history (90-day retention, owner/service only)
-- Zero player names, zero hands, zero IP addresses.
create table if not exists public.yay_audit_log (
  id uuid primary key default gen_random_uuid(),
  room_created_at timestamptz not null,
  room_ended_at timestamptz not null default now(),
  game_id text not null,
  player_count integer not null check (player_count >= 0),
  winner_type text not null check (winner_type in ('profile', 'guest', 'none')),
  recorded_at timestamptz not null default now()
);

create index if not exists yay_audit_log_recorded_at_idx
  on public.yay_audit_log (recorded_at desc);

alter table public.yay_audit_log enable row level security;
revoke all on public.yay_audit_log from anon, authenticated;

-- 5. Server-side RPCs for recording personal/public results and minimal audit events
create or replace function public.yay_record_match_result(
  p_room_key text,
  p_game_id text,
  p_match_key text,
  p_rank integer,
  p_is_winner boolean,
  p_cards_remaining integer default null,
  p_score integer default null,
  p_publish boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile record;
  v_result_id uuid;
begin
  if v_user_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Non-anonymous profile session required';
  end if;

  if p_rank < 1 then
    raise exception 'Rank must be at least 1';
  end if;

  -- Skip silently if the user previously soft-deleted this match claim (blocks re-import).
  select id into v_result_id
  from public.yay_personal_results
  where user_id = v_user_id and match_key = p_match_key;

  if v_result_id is not null then
    return v_result_id;
  end if;

  insert into public.yay_personal_results (
    user_id, room_key, game_id, match_key, rank, is_winner, cards_remaining, score
  ) values (
    v_user_id, p_room_key, p_game_id, p_match_key, p_rank, p_is_winner, p_cards_remaining, p_score
  )
  returning id into v_result_id;

  if p_publish then
    select alias, color, avatar_id, leaderboard_opt_in
    into v_profile
    from public.yay_profiles
    where user_id = v_user_id;

    if found and v_profile.leaderboard_opt_in then
      insert into public.yay_public_results (
        match_key, game_id, alias, color, avatar_id, rank, is_winner, score, personal_result_id
      ) values (
        p_match_key, p_game_id, v_profile.alias, v_profile.color, v_profile.avatar_id,
        p_rank, p_is_winner, p_score, v_result_id
      );
    end if;
  end if;

  return v_result_id;
end;
$$;

revoke all on function public.yay_record_match_result(text, text, text, integer, boolean, integer, integer, boolean) from public;
grant execute on function public.yay_record_match_result(text, text, text, integer, boolean, integer, integer, boolean) to authenticated;

create or replace function public.yay_record_audit_event(
  p_room_created_at timestamptz,
  p_game_id text,
  p_player_count integer,
  p_winner_type text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  if p_winner_type not in ('profile', 'guest', 'none') then
    raise exception 'Invalid winner type';
  end if;
  insert into public.yay_audit_log (
    room_created_at, room_ended_at, game_id, player_count, winner_type
  ) values (
    p_room_created_at, now(), p_game_id, greatest(0, p_player_count), p_winner_type
  );
end;
$$;

revoke all on function public.yay_record_audit_event(timestamptz, text, integer, text) from public;
grant execute on function public.yay_record_audit_event(timestamptz, text, integer, text) to authenticated;

create or replace function public.yay_cleanup_audit_log()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  delete from public.yay_audit_log
  where recorded_at < now() - interval '90 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.yay_cleanup_audit_log() from public, anon, authenticated;

-- India DPDP Sec. 6(4) & Sec. 12: Easy withdrawal of consent and erasure of own profile data.
-- Deletes linked public Hall of Fame entries, personal history, and profile row atomically.
create or replace function public.yay_delete_own_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Non-anonymous profile session required';
  end if;

  delete from public.yay_public_results
  where personal_result_id in (
    select id from public.yay_personal_results where user_id = v_user_id
  );

  delete from public.yay_personal_results
  where user_id = v_user_id;

  delete from public.yay_profiles
  where user_id = v_user_id;
end;
$$;

revoke all on function public.yay_delete_own_profile() from public;
grant execute on function public.yay_delete_own_profile() to authenticated;
