begin;

revoke all on public.yay_profiles, public.yay_personal_results from public, anon;
grant select, insert, update on public.yay_profiles to authenticated;
grant select on public.yay_personal_results to authenticated;
grant select on public.yay_public_results to anon, authenticated;

-- Results are written and deleted only through the existing checked functions.
revoke insert, update, delete on public.yay_personal_results, public.yay_public_results
  from public, anon, authenticated;

commit;
