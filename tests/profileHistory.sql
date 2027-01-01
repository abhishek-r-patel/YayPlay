-- Disposable testdb only: synthetic fixtures and all writes roll back.
begin;
select set_config('yayplay.testdb_verification', :'testdb_verification', true);

do $$
begin
  if current_setting('yayplay.testdb_verification', true) is distinct from 'approved-disposable-testdb' then
    raise exception 'Confirm the disposable testdb before running profile history checks';
  end if;
  if to_regprocedure('public.yay_join_room_v24(text,text,text,text,text)') is null then
    raise exception 'Apply v24 before verifying post-retirement profile history';
  end if;
  if not exists(select 1 from supabase_migrations.schema_migrations where version = '20270117000000') then
    raise exception 'Apply v25 profile table permissions before verifying history';
  end if;
  if has_function_privilege('authenticated', 'public.yay_recover_player_v3(text,text,text)', 'execute')
      or has_function_privilege('authenticated', 'public.yay_recover_player_v4(text,text,text)', 'execute')
      or has_function_privilege('authenticated', 'public.yay_join_room_v2(text,text,text,text)', 'execute')
      or has_function_privilege('authenticated', 'public.yay_join_room_v3(text,text,text,text,text)', 'execute')
      or has_function_privilege('authenticated', 'public.yay_join_room_v4(text,text,text,text,text,text)', 'execute') then
    raise exception 'Legacy join or recovery is still callable';
  end if;
  if exists(select 1 from public.yay_members where recovery_verifier is not null) then
    raise exception 'Retired place-code verifiers remain';
  end if;
end;
$$;

select version from supabase_migrations.schema_migrations
  where version in ('20270116000000', '20270117000000') order by version;

create function pg_temp.history_assert(p_ok boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'History check failed: %', p_message; end if;
end;
$$;

create function pg_temp.history_identity(p_user uuid, p_anonymous boolean) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user, 'role', 'authenticated', 'is_anonymous', p_anonymous)::text, true);
end;
$$;

do $$
begin
  execute format('grant usage on schema %I to authenticated',
    (select nspname from pg_namespace where oid = pg_my_temp_schema()));
end;
$$;

do $$
declare
  v_case text;
  v_host uuid;
  v_player uuid;
  v_other uuid;
  v_profile uuid;
  v_stranger uuid;
  v_room uuid;
  v_code text;
  v_game text;
  v_start jsonb;
  v_match uuid;
  v_seat uuid;
  v_other_seat uuid;
  v_token uuid;
  v_result uuid;
  v_placements jsonb;
  v_outcome jsonb;
  v_failed boolean;
  v_public_count integer;
begin
  foreach v_case in array array['normal', 'draw', 'solo', 'walkover', 'disqualified']
  loop
    v_host := gen_random_uuid();
    v_player := gen_random_uuid();
    v_other := gen_random_uuid();
    v_profile := gen_random_uuid();
    v_stranger := gen_random_uuid();
    v_room := gen_random_uuid();
    v_code := upper(translate(substr(replace(v_room::text, '-', ''), 1, 6), '0123456789abcdef', 'ABCDEFGHJKMNPQRS'));
    v_game := case when v_case = 'solo' then 'memory-match' else 'four-in-a-row' end;
    insert into auth.users(id, is_anonymous)
      values (v_host, true), (v_player, true), (v_other, true), (v_profile, false), (v_stranger, false);
    insert into public.yay_rooms(id, code, host_id, phase, contract_version)
      values (v_room, v_code, v_host, 'lobby', 4);

    perform pg_temp.history_identity(v_player, true);
    set local role authenticated;
    perform public.yay_join_room_v23(v_code, 'History player', '#123ABC', 'player', '08-star');
    v_token := public.yay_request_profile_link_v14(v_room);
    reset role;
    perform pg_temp.history_identity(v_profile, false);
    set local role authenticated;
    insert into public.yay_profiles(user_id, alias, color, avatar_id, leaderboard_opt_in)
      values (v_profile, 'Synthetic history', '#123ABC', '08-star', true);
    perform public.yay_confirm_profile_link_v14(v_token);
    v_failed := false;
    begin
      perform public.yay_confirm_profile_link_v14(v_token);
    exception when raise_exception then
      if sqlerrm not like '%expired%' then raise; end if;
      v_failed := true;
    end;
    perform pg_temp.history_assert(v_failed, 'profile-link token cannot be reused');
    reset role;
    if v_case = 'normal' then
      perform pg_temp.history_identity(v_player, true);
      set local role authenticated;
      v_failed := false;
      begin
        insert into public.yay_profiles(user_id, alias) values (v_player, 'Guest profile');
      exception when insufficient_privilege then
        if sqlerrm not like '%row-level security%' then raise; end if;
        v_failed := true;
      end;
      perform pg_temp.history_assert(v_failed, 'anonymous room identity cannot create a profile');
      reset role;
    end if;

    if v_case <> 'solo' then
      perform pg_temp.history_identity(v_other, true);
      set local role authenticated;
      perform public.yay_join_room_v23(v_code, 'History guest', '#456ABC', 'player', '01-cat');
      reset role;
    end if;
    perform pg_temp.history_identity(v_host, true);
    set local role authenticated;
    v_start := public.yay_start_game_v4(v_room, v_game);
    v_match := (v_start->>'gameId')::uuid;
    perform public.yay_set_match_publish_v14(v_room, v_match, true);
    reset role;
    select participant_id into v_seat from public.yay_match_players mp
      join public.yay_room_participants rp on rp.id = mp.participant_id
      where mp.match_id = v_match and rp.user_id = v_player;
    select participant_id into v_other_seat from public.yay_match_players mp
      join public.yay_room_participants rp on rp.id = mp.participant_id
      where mp.match_id = v_match and rp.user_id = v_other;
    v_placements := jsonb_build_array(jsonb_build_object(
      'participantId', v_seat, 'placement', case when v_case = 'disqualified' then null else 1 end,
      'disqualified', v_case = 'disqualified', 'points', 12));
    if v_case <> 'solo' then
      v_placements := v_placements || jsonb_build_array(jsonb_build_object(
        'participantId', v_other_seat, 'placement', case when v_case = 'normal' then 2 else 1 end,
        'disqualified', v_case = 'walkover', 'points', 0));
      if v_case = 'walkover' then
        v_placements := jsonb_set(v_placements, '{1,placement}', 'null');
      end if;
    end if;
    set local role authenticated;
    if v_case in ('draw', 'solo') then
      v_outcome := public.yay_settle_match_v14(
        v_room, v_match, v_game, null, v_placements, repeat('a', 64), false, 'standard');
      perform pg_temp.history_assert(v_outcome = public.yay_settle_match_v14(
        v_room, v_match, v_game, null, v_placements, repeat('a', 64), false, 'standard'), 'draw/solo retry is idempotent');
    else
      v_outcome := public.yay_settle_match_v9(
        v_room, v_match, v_game, case when v_case = 'disqualified' then v_other_seat else v_seat end,
        v_placements, repeat('b', 64), v_case in ('walkover', 'disqualified'), 'standard');
      perform pg_temp.history_assert(v_outcome = public.yay_settle_match_v9(
        v_room, v_match, v_game, case when v_case = 'disqualified' then v_other_seat else v_seat end,
        v_placements, repeat('b', 64), v_case in ('walkover', 'disqualified'), 'standard'), 'winner retry is idempotent');
    end if;
    reset role;

    perform pg_temp.history_assert(
      (select count(*) from public.yay_personal_results where match_key = v_match::text) =
        case when v_case = 'disqualified' then 0 else 1 end, 'eligible linked profile gets exactly one result: ' || v_case);
    perform pg_temp.history_assert(
      (select count(*) from public.yay_public_results where match_key = v_match::text) =
        case when v_case in ('normal', 'draw') then 1 else 0 end, 'publication excludes solo, walkover, DQ and guests: ' || v_case);
    if v_case = 'disqualified' then continue; end if;
    select id into v_result from public.yay_personal_results where match_key = v_match::text;
    perform pg_temp.history_identity(v_stranger, false);
    set local role authenticated;
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_personal_results where id = v_result), 'other profile cannot read history');
    if v_case = 'normal' then
      perform pg_temp.history_assert(
        not exists(select 1 from public.yay_profiles where user_id = v_profile), 'other profile cannot read profile data');
      update public.yay_profiles set alias = 'Changed by stranger' where user_id = v_profile;
    end if;
    perform pg_temp.history_identity(v_profile, false);
    perform pg_temp.history_assert(
      (select count(*) from public.yay_personal_results where id = v_result) = 1, 'owner can read history');
    if v_case = 'normal' then
      perform pg_temp.history_assert(
        (select alias = 'Synthetic history' from public.yay_profiles where user_id = v_profile),
        'other profile cannot update owner data');
      insert into public.yay_profiles(user_id, alias, color, avatar_id, leaderboard_opt_in)
        values (v_profile, 'Updated history', '#123ABC', '08-star', true)
        on conflict (user_id) do update set alias = excluded.alias;
      perform pg_temp.history_assert(
        (select alias = 'Updated history' from public.yay_profiles where user_id = v_profile),
        'owner profile upsert can update its existing row');
      v_failed := false;
      begin
        update public.yay_personal_results set score = 999 where id = v_result;
      exception when insufficient_privilege then v_failed := true;
      end;
      perform pg_temp.history_assert(v_failed, 'owner cannot directly change recorded results');
      v_failed := false;
      begin
        update public.yay_public_results set alias = 'Direct write' where match_key = v_match::text;
      exception when insufficient_privilege then v_failed := true;
      end;
      perform pg_temp.history_assert(v_failed, 'client cannot directly change published results');
      reset role;
      set local role anon;
      select count(*) into v_public_count from public.yay_public_results where match_key = v_match::text;
      reset role;
      perform pg_temp.history_assert(v_public_count = 1, 'guest can read the published Hall of Fame');
      set local role authenticated;
    end if;
    if v_case in ('draw', 'solo') then
      perform pg_temp.history_assert(
        (select not is_winner from public.yay_personal_results where id = v_result), 'draw/solo result has no winner');
    end if;
    update public.yay_profiles set leaderboard_opt_in = false where user_id = v_profile;
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_public_results where match_key = v_match::text), 'opt-out removes publication');
    perform public.yay_delete_personal_result(v_result);
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_personal_results where id = v_result), 'deleted result is hidden from its owner');
    reset role;
    perform public.yay_record_seat_result_v14(v_match, v_seat, true);
    perform pg_temp.history_assert(
      (select count(*) from public.yay_personal_results where id = v_result and deleted_at is not null) = 1,
      'deleted result cannot be imported again');
    set local role authenticated;
    perform public.yay_unlink_all_rooms_v14();
    reset role;
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_profile_links where profile_user_id = v_profile), 'sign-out unlink stops future saving');
    set local role authenticated;
    perform public.yay_delete_own_profile();
    reset role;
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_profiles where user_id = v_profile)
      and not exists(select 1 from public.yay_personal_results where user_id = v_profile), 'profile erasure removes app data');
    perform public.yay_record_seat_result_v14(v_match, v_seat, true);
    perform pg_temp.history_assert(
      not exists(select 1 from public.yay_personal_results where user_id = v_profile), 'settlement cannot recreate erased app data');
  end loop;
  raise notice 'Profile history checks passed: linking, owner isolation, normal/draw/solo/DQ/walkover, retries, opt-out, deletion and erasure';
end;
$$;

rollback;
