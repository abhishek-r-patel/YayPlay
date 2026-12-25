do $$
begin
  if current_user <> 'postgres' or current_database() <> 'postgres' then
    raise exception 'YayPlay cleanup must be installed by postgres in the postgres database';
  end if;
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'pg_cron must be installed before scheduling YayPlay cleanup';
  end if;
  if exists (select 1 from pg_roles where rolname = 'yayplay_cleanup_runner') then
    raise exception 'YayPlay cleanup runner role already exists';
  end if;
  if to_regclass('public.yay_cleanup_jobs') is not null then
    raise exception 'YayPlay cleanup job registry already exists';
  end if;
end;
$$;

create table public.yay_cleanup_jobs (
  kind text primary key check (kind in ('cleanup', 'history')),
  job_id bigint not null unique
);
alter table public.yay_cleanup_jobs enable row level security;
revoke all on public.yay_cleanup_jobs from public, anon, authenticated;

create role yayplay_cleanup_runner nologin;
grant usage on schema public to yayplay_cleanup_runner;
grant execute on function public.yay_cleanup() to yayplay_cleanup_runner;
grant yayplay_cleanup_runner to postgres;

insert into public.yay_cleanup_jobs (kind, job_id) values ('cleanup', cron.schedule(
  '0 * * * *',
  $job$
    begin;
    set local statement_timeout = '30s';
    set local role yayplay_cleanup_runner;
    select public.yay_cleanup();
    commit;
  $job$
));

insert into public.yay_cleanup_jobs (kind, job_id) values ('history', cron.schedule(
  '15 0 * * *',
  $job$
    begin;
    set local statement_timeout = '30s';
    delete from cron.job_run_details
    where end_time < now() - interval '7 days'
      and jobid in (select job_id from public.yay_cleanup_jobs);
    commit;
  $job$
));
