-- YayPlay Platform v17 — Bomb Defuse (22 playable) and "team won / team lost" results.
-- Keeps already-applied migrations immutable. Draft only — do not apply without approval.

create or replace function public.yay_allow_game_key(p_game_key text)
returns boolean
language sql
immutable
as $$
  select p_game_key in (
    'yuno',
    'noughts-and-crosses',
    'four-in-a-row',
    'snakes-and-ladders',
    'make-21',
    'ludo-blitz',
    'colour-clash',
    'simon-says',
    'quiz-show',
    'word-rush',
    'fib-finder',
    'bomb-pass',
    'hot-potato-meteor',
    'category-crunch',
    'memory-match',
    'dots-and-boxes',
    'snap',
    'pass-the-poison',
    'battleships',
    'bluff-cheat',
    'sneak-peek',
    'bomb-defuse'
  );
$$;

revoke all on function public.yay_allow_game_key(text) from public, anon;
grant execute on function public.yay_allow_game_key(text) to authenticated;

-- Same as v15, except team results are never published to the Hall of Fame.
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
  -- Solo games, walkovers and team games stay private so they cannot pad public rankings.
  if v_result_id is null or not p_publish or not v_profile.leaderboard_opt_in
      or v_players < 2 or coalesce(v_match.walkover, false)
      or coalesce(v_match.outcome ? 'teamWon', false) then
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

-- Settlement for team games: everyone shares first place and wins or loses together.
create function public.yay_settle_team_match_v17(
  p_room_id uuid,
  p_match_id uuid,
  p_game_key text,
  p_team_won boolean,
  p_placements jsonb,
  p_fingerprint text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_outcome jsonb;
  v_count integer;
begin
  perform public.yay_set_v2_write();
  if p_team_won is null
      or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
      or coalesce(jsonb_typeof(p_placements), '') <> 'array'
      or coalesce(p_game_key, '') <> 'bomb-defuse' then
    raise exception 'Invalid result';
  end if;
  perform 1 from public.yay_rooms
    where id = p_room_id and host_id = auth.uid() and expires_at > now()
      and contract_version in (2, 4) for update;
  if not found then raise exception 'Host is not authorized or room expired'; end if;
  select * into v_match from public.yay_matches
    where id = p_match_id and room_id = p_room_id for update;
  if not found or v_match.game_id <> p_game_key then raise exception 'Match not found'; end if;
  v_outcome := jsonb_build_object(
    'gameKey', p_game_key,
    'winnerId', null,
    'placements', p_placements,
    'walkover', false,
    'matchFormat', 'standard',
    'teamWon', p_team_won
  );
  if v_match.settled_at is not null then
    if v_match.fingerprint = p_fingerprint and v_match.outcome = v_outcome then
      return v_outcome;
    end if;
    raise exception 'This match was already settled differently';
  end if;
  if not exists (
    select 1 from public.yay_rooms where id = p_room_id and phase = 'game' and game_id = p_match_id
  ) then raise exception 'The match is no longer active'; end if;
  select count(*) into v_count from public.yay_match_players where match_id = p_match_id;
  if v_count < 2
      or jsonb_array_length(p_placements) <> v_count
      or (select count(distinct e->>'participantId') from jsonb_array_elements(p_placements) e) <> v_count
      or exists (
        select 1 from jsonb_array_elements(p_placements) e
        where jsonb_typeof(e) <> 'object'
          or coalesce(e->>'disqualified', '') <> 'false'
          or coalesce(e->>'placement', '') <> '1'
          or coalesce(jsonb_typeof(e->'points'), '') <> 'number'
          or (e->>'points')::integer < 0
          or not exists (
            select 1 from public.yay_match_players
            where match_id = p_match_id and participant_id::text = e->>'participantId'
          )
      ) then
    raise exception 'Invalid player placement';
  end if;
  update public.yay_match_players mp set
    placement = 1,
    is_winner = p_team_won,
    disqualified = false,
    points = (entry->>'points')::integer
    from jsonb_array_elements(p_placements) entry
    where mp.match_id = p_match_id
      and mp.participant_id::text = entry->>'participantId';
  update public.yay_matches set
    fingerprint = p_fingerprint,
    outcome = v_outcome,
    walkover = false,
    settled_at = now()
    where id = p_match_id;
  return v_outcome;
end;
$$;

revoke all on function public.yay_settle_team_match_v17(uuid, uuid, text, boolean, jsonb, text) from public, anon, authenticated;
grant execute on function public.yay_settle_team_match_v17(uuid, uuid, text, boolean, jsonb, text) to authenticated;
