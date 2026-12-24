-- Defense in depth for the Demo project. Safe to run more than once.
-- Only the Worker's secret key (service_role) reaches call data and files.
begin;
set local lock_timeout = '5s';

-- Existing objects: browsers get nothing, the Worker reads calls and writes
-- only through the three functions.
alter table public."Call" enable row level security;
revoke all on table public."Call" from public, anon, authenticated, service_role;
grant select on table public."Call" to service_role;

revoke all on function public.save_demo_call(text,timestamptz,uuid),
  public.end_demo_calls(text[],timestamptz), public.reconcile_demo_calls(text[],timestamptz)
  from public, anon, authenticated;
grant execute on function public.save_demo_call(text,timestamptz,uuid),
  public.end_demo_calls(text[],timestamptz), public.reconcile_demo_calls(text[],timestamptz)
  to service_role;

-- Future objects created by postgres start private. Grant access explicitly.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres revoke execute on functions from public;

-- A restrictive policy wins over any permissive policy added later by mistake.
drop policy if exists "HelpBox buckets are server only" on storage.objects;
create policy "HelpBox buckets are server only" on storage.objects
  as restrictive for all to anon, authenticated
  using (bucket_id not in ('calls', 'demo-ads', 'demo-assignments'))
  with check (bucket_id not in ('calls', 'demo-ads', 'demo-assignments'));

-- Abort the whole migration if anything is still reachable from a browser.
do $$
declare
  role_name text;
  fn regprocedure;
begin
  foreach role_name in array array['anon', 'authenticated'] loop
    if has_table_privilege(role_name, 'public."Call"', 'select,insert,update,delete,truncate')
      or has_any_column_privilege(role_name, 'public."Call"', 'select,insert,update') then
      raise exception '% can still access Call', role_name;
    end if;
    for fn in select p.oid::regprocedure from pg_proc p
      where p.pronamespace = 'public'::regnamespace
        and p.proname in ('save_demo_call', 'end_demo_calls', 'reconcile_demo_calls') loop
      if has_function_privilege(role_name, fn, 'execute') then
        raise exception '% can still execute %', role_name, fn;
      end if;
    end loop;
  end loop;
  if exists (select from storage.buckets
      where id in ('calls', 'demo-ads', 'demo-assignments') and public) then
    raise exception 'A HelpBox bucket is public. Make it private before migrating.';
  end if;
end $$;
notify pgrst, 'reload schema';
commit;
