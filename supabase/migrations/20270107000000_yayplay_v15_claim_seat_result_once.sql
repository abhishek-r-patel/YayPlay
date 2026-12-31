-- YayPlay Platform v15 — a finished seat result can be saved to one profile only.
-- Without this, switching profiles on the results screen copied the same result into each.

alter table public.yay_match_players
  add column if not exists history_claimed boolean not null default false;

create or replace function public.yay_record_seat_result_v14(
  p_match_id uuid,
  p_participant_id uuid,
  p_publish boolean
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_seat public.yay_match_players;
  v_profile public.yay_profiles;
  v_user_id uuid;
  v_identities uuid[];
  v_players integer;
  v_result_id uuid;
begin
  select * into v_match from public.yay_matches where id = p_match_id and settled_at is not null;
  if not found then return; end if;
  select * into v_seat from public.yay_match_players
    where match_id = p_match_id and participant_id = p_participant_id;
  if not found or v_seat.disqualified or v_seat.placement is null then return; end if;
  select user_id into v_user_id from public.yay_room_participants where id = p_participant_id;
  v_identities := public.yay_seat_identities_v14(v_match.room_id, v_user_id);
  select p.* into v_profile
    from public.yay_profile_links l
    join public.yay_profiles p on p.user_id = l.profile_user_id
    where l.room_id = v_match.room_id and l.member_user_id = any(v_identities)
    order by l.created_at desc limit 1
    for share of p;
  if not found then return; end if;

  -- The first profile to save this seat keeps it, even if that result is later deleted.
  update public.yay_match_players set history_claimed = true
    where match_id = p_match_id and participant_id = p_participant_id and not history_claimed;
  if not found then return; end if;

  insert into public.yay_personal_results (
    user_id, room_key, game_id, match_key, rank, is_winner, score
  ) values (
    v_profile.user_id, v_match.room_id::text, v_match.game_id, v_match.id::text,
    v_seat.placement, v_seat.is_winner, v_seat.points
  )
  on conflict (user_id, match_key) do nothing
  returning id into v_result_id;

  select count(*) into v_players from public.yay_match_players where match_id = p_match_id;
  -- Solo games and walkovers stay private so they cannot pad public rankings.
  if v_result_id is null or not p_publish or not v_profile.leaderboard_opt_in
      or v_players < 2 or coalesce(v_match.walkover, false) then
    return;
  end if;
  insert into public.yay_public_results (
    match_key, game_id, alias, color, avatar_id, rank, is_winner, score, personal_result_id
  ) values (
    v_match.id::text, v_match.game_id, v_profile.alias, v_profile.color, v_profile.avatar_id,
    v_seat.placement, v_seat.is_winner, v_seat.points, v_result_id
  );
end;
$$;

revoke all on function public.yay_record_seat_result_v14(uuid, uuid, boolean) from public, anon, authenticated;
