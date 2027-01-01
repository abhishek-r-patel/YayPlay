do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'supabase_admin') then
    create role supabase_admin nologin;
  end if;
end;
$$;

-- Match Supabase's public-table defaults; migrations explicitly revoke private table access.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

create schema auth;
create schema realtime;
create schema cron;
create schema extensions;

insert into pg_catalog.pg_extension(
  oid, extname, extowner, extnamespace, extrelocatable, extversion, extconfig, extcondition
)
select 990001, 'pg_cron', 'postgres'::regrole, 'cron'::regnamespace,
  false, 'synthetic-test-scaffold', null, null;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  is_anonymous boolean not null default true
);

create function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create function auth.jwt() returns jsonb
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb)
$$;

create table realtime.messages (
  id bigint generated always as identity primary key,
  extension text not null,
  topic text not null
);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text
language sql stable as $$
  select current_setting('request.jwt.claim.topic', true)
$$;

create table cron.job_run_details (
  jobid bigint not null,
  end_time timestamptz
);
create function cron.schedule(text, text) returns bigint
language sql volatile as $$
  select floor(extract(epoch from clock_timestamp()) * 1000000)::bigint
$$;

grant usage on schema public, auth, realtime, cron, extensions to anon, authenticated;
grant execute on function auth.uid(), auth.jwt(), realtime.topic() to anon, authenticated;

create function public.test_auth(p_user uuid, p_anonymous boolean default true) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), true);
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user, 'is_anonymous', p_anonymous)::text, true);
end;
$$;

create function public.test_assert(p_ok boolean, p_message text) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then raise exception 'Assertion failed: %', p_message; end if;
end;
$$;

create function public.test_expect_error(p_statement text, p_message text default null) returns void
language plpgsql as $$
declare v_failed boolean := false; v_error text;
begin
  begin
    execute p_statement;
  exception when others then
    v_failed := true;
    get stacked diagnostics v_error = message_text;
  end;
  if not v_failed then raise exception 'Expected statement to fail: %', p_statement; end if;
  if p_message is not null and position(p_message in coalesce(v_error, '')) = 0 then
    raise exception 'Expected error containing "%", got "%"', p_message, v_error;
  end if;
end;
$$;
