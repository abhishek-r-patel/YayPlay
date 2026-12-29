-- YayPlay Platform v9 — Multi-game settlement (DRAFT ONLY — NOT YET APPLIED)
-- Extends settlement to the 5 new games while keeping applied v1-v8 migrations
-- immutable and preserving each game's native scoring scale.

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
    'ludo-blitz'
  );
$$;

create or replace function public.yay_settle_match_v9(
  p_room_id uuid,
  p_match_id uuid,
  p_game_key text,
  p_winner_participant_id uuid,
  p_placements jsonb,
  p_fingerprint text,
  p_walkover boolean,
  p_match_format text default 'standard'
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_match public.yay_matches;
  v_outcome jsonb;
  v_entry jsonb;
  v_count integer;
  v_eligible_count integer;
begin
  perform public.yay_set_v2_write();
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
      or jsonb_typeof(p_placements) <> 'array' or p_walkover is null
      or not public.yay_allow_game_key(coalesce(p_game_key, '')) then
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
    'gameKey', p_game_key,
    'winnerId', p_winner_participant_id,
    'placements', p_placements,
    'walkover', p_walkover,
    'matchFormat', p_match_format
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
  if p_game_key = 'yuno' and p_match_format = 'classic-500' and not p_walkover and not exists (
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

revoke all on function public.yay_allow_game_key(text) from public, anon;
grant execute on function public.yay_allow_game_key(text) to authenticated;
revoke all on function public.yay_settle_match_v9(uuid, uuid, text, uuid, jsonb, text, boolean, text) from public, anon;
grant execute on function public.yay_settle_match_v9(uuid, uuid, text, uuid, jsonb, text, boolean, text) to authenticated;
