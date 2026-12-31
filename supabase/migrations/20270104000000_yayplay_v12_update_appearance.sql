-- v12: allow joined room members to update their own color and avatar
-- NOTE: Draft migration for review. Do not apply to hosted DB without owner approval.

create or replace function public.yay_update_appearance_v12(
  p_room_id uuid,
  p_color text,
  p_avatar_id text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_updated integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required.';
  end if;
  if p_color is null or p_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'Invalid color format.';
  end if;
  if p_avatar_id is null or length(p_avatar_id) < 2 or length(p_avatar_id) > 40 then
    raise exception 'Invalid avatar id.';
  end if;

  perform set_config('yayplay.contract_write', 'v2', true);

  update public.yay_members
     set color = upper(p_color),
         avatar_id = p_avatar_id,
         last_seen_at = now()
   where room_id = p_room_id
     and user_id = v_user_id;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', false, 'reason', 'Member not found in this room.');
  end if;

  update public.yay_room_participants
     set color = upper(p_color),
         avatar_id = p_avatar_id
   where room_id = p_room_id
     and user_id = v_user_id;

  return jsonb_build_object(
    'ok', true,
    'color', upper(p_color),
    'avatarId', p_avatar_id
  );
end;
$$;

revoke all on function public.yay_update_appearance_v12(uuid, text, text) from public;
grant execute on function public.yay_update_appearance_v12(uuid, text, text) to authenticated;
