-- YayPlay — team results (v17) no longer add to a room's win count.
-- Same as v4, except matches with a team outcome are skipped. Draft only — do not apply without approval.

create or replace function public.yay_room_standings_v4(p_room_id uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (
    select 1 from public.yay_rooms r
    where r.id = p_room_id and r.expires_at > now() and r.contract_version = 4
      and (r.host_id = auth.uid() or exists (
        select 1 from public.yay_members m
        where m.room_id = r.id and m.user_id = auth.uid() and not m.disqualified
      ))
  ) then
    raise exception 'Room membership is required';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'color', p.color,
      'avatarId', p.avatar_id,
      'wins', coalesce((
        select count(*) from public.yay_match_players mp
        join public.yay_matches m on m.id = mp.match_id
        where mp.participant_id = p.id and mp.is_winner and m.settled_at is not null
          and not coalesce(m.outcome ? 'teamWon', false)
      ), 0)
    ) order by p.created_at, p.id)
    from public.yay_room_participants p
    where p.room_id = p_room_id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.yay_room_standings_v4(uuid) from public, anon;
grant execute on function public.yay_room_standings_v4(uuid) to authenticated;
