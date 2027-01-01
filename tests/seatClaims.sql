begin;

select set_config('yayplay.allow_display_pair', '1', true);

insert into auth.users(id, is_anonymous)
select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid, n <> 100
from generate_series(1, 100) n
on conflict (id) do nothing;
delete from public.yay_identities where user_id = '00000000-0000-0000-0000-000000000016';

insert into public.yay_rooms(id, code, host_id, phase, contract_version, locked)
values
 ('10000000-0000-0000-0000-000000000001', 'ABC234', '00000000-0000-0000-0000-000000000001', 'game', 4, true),
 ('10000000-0000-0000-0000-000000000002', 'DEF345', '00000000-0000-0000-0000-000000000007', 'lobby', 4, false),
 ('10000000-0000-0000-0000-000000000003', 'GHJ456', '00000000-0000-0000-0000-000000000007', 'lobby', 4, false),
 ('10000000-0000-0000-0000-000000000004', 'RST234', '00000000-0000-0000-0000-000000000001', 'game', 4, true),
 ('10000000-0000-0000-0000-000000000005', 'UVW345', '00000000-0000-0000-0000-000000000007', 'lobby', 4, false);

insert into public.yay_members(
  room_id, user_id, name, color, avatar_id, role, requested_role, connected,
  disconnected_at, recovery_verifier, disqualified, left_at, display_only
)
values
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Host', '#111111', '08-star', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'Rose', '#AA1122', '01-cat', 'player', 'player', false, now(), extensions.crypt('ABCDEFGH', extensions.gen_salt('bf', 4)), false, null, false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000014', 'Queued', '#BB2233', '02-dog', 'spectator', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000010', 'Watcher', '#CC3344', '03-rabbit', 'spectator', 'spectator', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000009', 'Display', '#DD4455', '04-bird', 'spectator', 'spectator', false, now(), null, false, null, true),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000011', 'Disqualified', '#EE5566', '05-fish', 'player', 'player', false, now(), null, true, null, false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000012', 'Left', '#FF6677', '06-ghost', 'player', 'player', false, now(), null, false, now(), false),
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013', 'Kicked', '#117788', '08-star', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000019', 'Second Seat', '#228899', '09-fox', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000022', 'First Refusal', '#3399AA', '10-bear', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000023', 'Second Refusal', '#44AABB', '11-frog', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000025', 'Race Seat', '#55BBCC', '13-owl', 'player', 'player', false, now(), null, false, null, false),
 ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000033', 'Expired Room Seat', '#66CCDD', '14-penguin', 'player', 'player', false, now(), null, false, null, false);

insert into public.yay_kicked_members(room_id, user_id)
values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000013');

insert into public.yay_profiles(user_id, alias, color, avatar_id)
values ('00000000-0000-0000-0000-000000000100', 'Linked profile', '#123456', '08-star');
insert into public.yay_profile_links(room_id, member_user_id, profile_user_id)
values (
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000100'
);

insert into public.yay_room_participants(id, room_id, user_id, name, color, avatar_id)
values (
  '20000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  'Rose', '#AA1122', '01-cat'
);
insert into public.yay_matches(id, room_id, game_id, fingerprint, outcome, winner_participant_id, settled_at)
values (
  '30000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'yuno', 'test-fingerprint', '{}'::jsonb,
  '20000000-0000-0000-0000-000000000001', now()
);
insert into public.yay_match_players(
  match_id, participant_id, name, color, placement, is_winner, points, avatar_id
)
values (
  '30000000-0000-0000-0000-000000000001',
  '20000000-0000-0000-0000-000000000001',
  'Rose', '#AA1122', 1, true, 42, '01-cat'
);

select public.test_assert(
  (select relrowsecurity from pg_class where oid = 'public.yay_seat_claims'::regclass),
  'claims table has RLS enabled'
);
select public.test_assert(not has_table_privilege('anon', 'public.yay_seat_claims', 'select')
  and not has_table_privilege('authenticated', 'public.yay_seat_claims', 'select')
  and not exists (
    select 1 from aclexplode(coalesce(
      (select relacl from pg_class where oid = 'public.yay_seat_claims'::regclass),
      acldefault('r', (select relowner from pg_class where oid = 'public.yay_seat_claims'::regclass))
    )) where grantee = 0 and privilege_type = 'SELECT'
  ),
  'claims table has no direct read grants'
);
select public.test_assert(has_function_privilege(
  'authenticated', 'public.yay_request_seat_v23(text,uuid)', 'execute'
) and not has_function_privilege('anon', 'public.yay_request_seat_v23(text,uuid)', 'execute'),
  'only authenticated role can execute player RPCs'
);

select public.test_auth('00000000-0000-0000-0000-000000000003');
select public.test_assert(
  (select array_agg((s->>'playerId')::uuid order by (s->>'playerId')::uuid)
   from jsonb_array_elements(public.yay_away_seats_v23('ABC234')->'seats') s)
  = array[
    '00000000-0000-0000-0000-000000000002'::uuid,
    '00000000-0000-0000-0000-000000000014'::uuid
  ]::uuid[],
  'away seats include queued former players and exclude watchers, host, displays, DQ, left, and kicked seats'
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.test_expect_error(
  'select public.yay_away_seats_v23(''ABC234'')',
  'already belongs to the room'
);
select public.test_auth('00000000-0000-0000-0000-000000000015', false);
select public.test_expect_error(
  'select public.yay_away_seats_v23(''ABC234'')',
  'Anonymous authentication required'
);
select public.test_auth('00000000-0000-0000-0000-000000000016');
select public.test_expect_error(
  'select public.yay_away_seats_v23(''ABC234'')',
  'Unregistered identity'
);
select public.test_auth('00000000-0000-0000-0000-000000000007');
select public.test_expect_error(
  'select public.yay_seat_requests_v23(''10000000-0000-0000-0000-000000000001'')',
  'Only the active room host'
);
select public.test_expect_error(
  'select public.yay_check_seat_claim_v23(gen_random_uuid())',
  'not found'
);
select public.test_expect_error(
  'select public.yay_cancel_seat_claim_v23(gen_random_uuid())',
  'not found'
);

select public.test_auth('00000000-0000-0000-0000-000000000003');
create temporary table seat_claim_test_ids(label text primary key, id uuid not null);
insert into seat_claim_test_ids values (
  'original',
  (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_assert(
  (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
    = (select id from seat_claim_test_ids where label = 'original'),
  'repeated same request is idempotent'
);
select public.test_expect_error(
  'select public.yay_request_seat_v23(''DEF345'', ''00000000-0000-0000-0000-000000000019'')',
  'pending seat request'
);
select public.test_assert(
  (public.yay_cancel_seat_claim_v23((select id from seat_claim_test_ids where label = 'original'))->>'status')
    = 'cancelled',
  'player can cancel a pending request'
);
select public.test_assert(
  (public.yay_cancel_seat_claim_v23((select id from seat_claim_test_ids where label = 'original'))->>'status')
    = 'cancelled',
  'cancelling twice is idempotent'
);

select public.test_auth('00000000-0000-0000-0000-000000000004');
insert into seat_claim_test_ids values (
  'cap4', (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000005');
insert into seat_claim_test_ids values (
  'cap5', (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000006');
insert into seat_claim_test_ids values (
  'cap6', (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000018');
select public.test_expect_error(
  'select public.yay_request_seat_v23(''ABC234'', ''00000000-0000-0000-0000-000000000002'')',
  'three pending'
);
select public.test_auth('00000000-0000-0000-0000-000000000004');
select public.yay_cancel_seat_claim_v23((select id from seat_claim_test_ids where label = 'cap4'));
select public.test_auth('00000000-0000-0000-0000-000000000005');
select public.yay_cancel_seat_claim_v23((select id from seat_claim_test_ids where label = 'cap5'));
select public.test_auth('00000000-0000-0000-0000-000000000006');
select public.yay_cancel_seat_claim_v23((select id from seat_claim_test_ids where label = 'cap6'));

select public.test_auth('00000000-0000-0000-0000-000000000021');
insert into seat_claim_test_ids values (
  'expiry', (public.yay_request_seat_v23('DEF345', '00000000-0000-0000-0000-000000000019')->>'id')::uuid
);
update public.yay_seat_claims set expires_at = now() - interval '1 second'
 where id = (select id from seat_claim_test_ids where label = 'expiry');
select public.test_auth('00000000-0000-0000-0000-000000000021');
select public.yay_away_seats_v23('DEF345');
select public.test_assert(
  (select status = 'expired' from public.yay_seat_claims
   where id = (select id from seat_claim_test_ids where label = 'expiry')),
  'any subsequent RPC lazily expires timed-out claims'
);
select public.test_auth('00000000-0000-0000-0000-000000000034');
insert into seat_claim_test_ids values (
  'room-expiry',
  (public.yay_request_seat_v23('UVW345', '00000000-0000-0000-0000-000000000033')->>'id')::uuid
);
select set_config('yayplay.contract_write', 'v4', true);
update public.yay_rooms set expires_at = now() - interval '1 second'
 where id = '10000000-0000-0000-0000-000000000005';
select public.yay_away_seats_v23('ABC234');
select public.test_assert(
  (select status = 'expired' from public.yay_seat_claims
   where id = (select id from seat_claim_test_ids where label = 'room-expiry')),
  'room expiry lazily expires its pending requests on another RPC'
);
select public.test_auth('00000000-0000-0000-0000-000000000007');
select public.test_expect_error(
  'select public.yay_answer_seat_claim_v23(''10000000-0000-0000-0000-000000000005'', '
    || quote_literal((select id::text from seat_claim_test_ids where label = 'room-expiry'))
    || ', true)',
  'active room host'
);

do $$
declare
  v_case text;
  v_claim uuid;
  v_result jsonb;
  v_asker uuid;
begin
  foreach v_case in array array['disqualified', 'left', 'kicked'] loop
    v_asker := case v_case
      when 'disqualified' then '00000000-0000-0000-0000-000000000044'::uuid
      when 'left' then '00000000-0000-0000-0000-000000000045'::uuid
      else '00000000-0000-0000-0000-000000000046'::uuid
    end;
    perform public.test_auth(v_asker);
    v_claim := (public.yay_request_seat_v23(
      'DEF345', '00000000-0000-0000-0000-000000000019'
    )->>'id')::uuid;
    perform public.test_auth('00000000-0000-0000-0000-000000000007');
    perform set_config('yayplay.contract_write', 'v4', true);
    if v_case = 'disqualified' then
      update public.yay_members set disqualified = true
       where room_id = '10000000-0000-0000-0000-000000000002'
         and user_id = '00000000-0000-0000-0000-000000000019';
    elsif v_case = 'left' then
      update public.yay_members set left_at = now()
       where room_id = '10000000-0000-0000-0000-000000000002'
         and user_id = '00000000-0000-0000-0000-000000000019';
    else
      insert into public.yay_kicked_members(room_id, user_id)
       values ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000019');
    end if;
    v_result := public.yay_answer_seat_claim_v23(
      '10000000-0000-0000-0000-000000000002', v_claim, true
    );
    perform public.test_assert(v_result->>'status' = 'cancelled',
      'approval visibly cancels after seat becomes ' || v_case);
    update public.yay_members set disqualified = false, left_at = null
     where room_id = '10000000-0000-0000-0000-000000000002'
       and user_id = '00000000-0000-0000-0000-000000000019';
    delete from public.yay_kicked_members
     where room_id = '10000000-0000-0000-0000-000000000002'
       and user_id = '00000000-0000-0000-0000-000000000019';
  end loop;
end;
$$;

select public.test_auth('00000000-0000-0000-0000-000000000020');
insert into seat_claim_test_ids values (
  'refuse1', (public.yay_request_seat_v23('GHJ456', '00000000-0000-0000-0000-000000000022')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000007');
select public.yay_answer_seat_claim_v23(
  '10000000-0000-0000-0000-000000000003',
  (select id from seat_claim_test_ids where label = 'refuse1'), false
);
select public.test_auth('00000000-0000-0000-0000-000000000020');
insert into seat_claim_test_ids values (
  'refuse2', (public.yay_request_seat_v23('GHJ456', '00000000-0000-0000-0000-000000000023')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000007');
select public.yay_answer_seat_claim_v23(
  '10000000-0000-0000-0000-000000000003',
  (select id from seat_claim_test_ids where label = 'refuse2'), false
);
select public.test_auth('00000000-0000-0000-0000-000000000020');
select public.test_expect_error(
  'select public.yay_request_seat_v23(''GHJ456'', ''00000000-0000-0000-0000-000000000022'')',
  'declined two'
);

select public.test_auth('00000000-0000-0000-0000-000000000004');
insert into seat_claim_test_ids values (
  'owner-first', (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000002');
select public.yay_join_room_v4('ABC234', 'ignored', '#123456', 'player', 'ABCDEFGH', '01-cat');
select public.test_assert(
  (select connected from public.yay_members
   where room_id = '10000000-0000-0000-0000-000000000001'
     and user_id = '00000000-0000-0000-0000-000000000002'),
  'old owner joining first marks their seat connected while holding room lock'
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.test_assert(
  (public.yay_answer_seat_claim_v23(
    '10000000-0000-0000-0000-000000000001',
    (select id from seat_claim_test_ids where label = 'owner-first'), true
  )->>'status') = 'cancelled',
  'host approval cancels visibly after original owner returns first'
);

select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.yay_set_presence_v2(
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  false
);
select public.test_auth('00000000-0000-0000-0000-000000000003');
insert into seat_claim_test_ids values (
  'approved', (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000002')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
insert into seat_claim_test_ids values (
  'approved-json',
  (public.yay_answer_seat_claim_v23(
    '10000000-0000-0000-0000-000000000001',
    (select id from seat_claim_test_ids where label = 'approved'), true
  )->>'id')::uuid
);
select public.test_assert(
  (select user_id = '00000000-0000-0000-0000-000000000003'
      and recovered_from = '00000000-0000-0000-0000-000000000002'
      and recovery_lineage = array['00000000-0000-0000-0000-000000000002'::uuid]
      and not connected and left_at is null and recovery_verifier is null
   from public.yay_members
   where room_id = '10000000-0000-0000-0000-000000000001'
     and user_id = '00000000-0000-0000-0000-000000000003'),
  'approval transfers only identity and recovery/presence fields even in a locked room'
);
select public.test_assert(
  (select name = 'Rose' and color = '#AA1122' and avatar_id = '01-cat'
   from public.yay_members where room_id = '10000000-0000-0000-0000-000000000001'
     and user_id = '00000000-0000-0000-0000-000000000003')
  and (select user_id = '00000000-0000-0000-0000-000000000002'
        from public.yay_room_participants
        where id = '20000000-0000-0000-0000-000000000001')
  and (select points = 42 from public.yay_match_players
        where match_id = '30000000-0000-0000-0000-000000000001'),
  'seat appearance, participant lineage, and score remain intact'
);
select public.test_assert(
  '00000000-0000-0000-0000-000000000002'::uuid
    = any(public.yay_seat_identities_v14(
      '10000000-0000-0000-0000-000000000001',
      '00000000-0000-0000-0000-000000000003'
    ))
  and exists (select 1 from public.yay_profile_links
    where room_id = '10000000-0000-0000-0000-000000000001'
      and member_user_id = '00000000-0000-0000-0000-000000000002'
      and profile_user_id = '00000000-0000-0000-0000-000000000100'),
  'linked profile continues to resolve through the preserved recovery lineage'
);
insert into public.yay_matches(id, room_id, game_id, fingerprint, outcome, settled_at)
values (
  '30000000-0000-0000-0000-000000000002',
  '10000000-0000-0000-0000-000000000001',
  'bomb-defuse', 'team-fingerprint', '{"teamWon": true}'::jsonb, now()
);
insert into public.yay_match_players(
  match_id, participant_id, name, color, placement, is_winner, points, avatar_id
)
values (
  '30000000-0000-0000-0000-000000000002',
  '20000000-0000-0000-0000-000000000001',
  'Rose', '#AA1122', 1, true, 300, '01-cat'
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.test_assert(
  (public.yay_room_standings_v4('10000000-0000-0000-0000-000000000001')->0->>'wins')::integer = 1,
  'a team win does not add to the room win count'
);
select public.test_auth('00000000-0000-0000-0000-000000000003');
select public.test_assert(
  not (public.yay_check_seat_claim_v23(
    (select id from seat_claim_test_ids where label = 'approved')
  ) ? 'recoveryCode')
  and not (public.yay_check_seat_claim_v23(
    (select id from seat_claim_test_ids where label = 'approved')
  )->'result' ? 'hand')
  and (public.yay_check_seat_claim_v23(
    (select id from seat_claim_test_ids where label = 'approved')
  )->'result'->'participant'->>'playerId') = '00000000-0000-0000-0000-000000000003',
  'approved status exposes only the asking user’s ordinary seat data and no recovery code or hand'
);
do $$
begin
  for i in 1..16 loop
    perform public.yay_join_room_v23('ABC234', 'Rose', '#AA1122', 'player', '01-cat');
  end loop;
end;
$$;
select public.test_assert(
  (select recovered_from = '00000000-0000-0000-0000-000000000002'::uuid
      and connected
   from public.yay_members where room_id = '10000000-0000-0000-0000-000000000001'
     and user_id = '00000000-0000-0000-0000-000000000003'),
  'repeated codeless joins use valid opaque codes and preserve recovered_from'
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.yay_set_presence_v2(
  '10000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000003', false
);
select public.test_auth('00000000-0000-0000-0000-000000000003');
select public.test_expect_error(
  'select public.yay_answer_seat_claim_v23(''10000000-0000-0000-0000-000000000002'', '
    || quote_literal((select id::text from seat_claim_test_ids where label = 'approved'))
    || ', true)',
  'not found in this room'
);
select public.test_auth('00000000-0000-0000-0000-000000000002');
select public.test_expect_error(
  'select public.yay_join_room_v23(''ABC234'', ''Old phone'', ''#123456'', ''player'', ''08-star'')',
  'moved to another phone'
);
select public.test_expect_error(
  'select public.yay_join_room_v4(''ABC234'', ''Old phone'', ''#123456'', ''player'', ''ABCDEFGH'', ''01-cat'')',
  'moved to another phone'
);
select public.test_expect_error(
  'select public.yay_join_room_v4(''DEF345'', ''Old phone'', ''#123456'', ''player'', ''ABCDEFGH'', ''01-cat'')',
  'moved to another phone'
);
select public.test_auth('00000000-0000-0000-0000-000000000004');
select public.test_assert(
  (public.yay_check_seat_claim_v23(
    (select id from seat_claim_test_ids where label = 'owner-first')
  )->>'status') = 'cancelled',
  'cancelled claim retains its seat snapshot after owner reconnect'
);

select public.test_auth('00000000-0000-0000-0000-000000000029');
insert into seat_claim_test_ids values (
  'second-transfer',
  (public.yay_request_seat_v23('ABC234', '00000000-0000-0000-0000-000000000003')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.test_assert(
  (public.yay_answer_seat_claim_v23(
    '10000000-0000-0000-0000-000000000001',
    (select id from seat_claim_test_ids where label = 'second-transfer'), true
  )->>'status') = 'approved',
  'a subsequent eligible phone can recover the same away seat'
);
select public.test_auth('00000000-0000-0000-0000-000000000003');
select public.test_assert(
  (public.yay_check_seat_claim_v23(
    (select id from seat_claim_test_ids where label = 'approved')
  )->>'status') = 'cancelled',
  'the former approved claimant does not receive stale success after another transfer'
);

select public.test_auth('00000000-0000-0000-0000-000000000028');
insert into seat_claim_test_ids values (
  'joined-elsewhere',
  (public.yay_request_seat_v23('RST234', '00000000-0000-0000-0000-000000000025')->>'id')::uuid
);
select public.yay_join_room_v23('DEF345', 'Joined elsewhere', '#778899', 'player', '08-star');
select public.test_auth('00000000-0000-0000-0000-000000000001');
select public.test_assert(
  (public.yay_answer_seat_claim_v23(
    '10000000-0000-0000-0000-000000000004',
    (select id from seat_claim_test_ids where label = 'joined-elsewhere'), true
  )->>'status') = 'cancelled',
  'pending request cancels visibly when claimant acquires another room seat first'
);

select public.test_auth('00000000-0000-0000-0000-000000000026');
insert into seat_claim_test_ids values (
  'race26', (public.yay_request_seat_v23('RST234', '00000000-0000-0000-0000-000000000025')->>'id')::uuid
);
select public.test_auth('00000000-0000-0000-0000-000000000027');
insert into seat_claim_test_ids values (
  'race27', (public.yay_request_seat_v23('RST234', '00000000-0000-0000-0000-000000000025')->>'id')::uuid
);

commit;
