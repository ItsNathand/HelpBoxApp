-- Convert profile references to Auth references without guessing old identities.
begin;
set local lock_timeout = '5s';
lock table public."Call" in access exclusive mode;

do $$
begin
  if not exists (select from information_schema.columns where table_schema='public'
      and table_name='Call' and column_name='agent_profile_id') then
    alter table public."Call" rename column agent_id to agent_profile_id;
    alter table public."Call" add column agent_id uuid
      constraint call_staff_auth_fk references auth.users(id) on delete set null;
    if to_regclass('public."Agent"') is not null then
      update public."Call" c set agent_id = a.auth_user_id
      from public."Agent" a where a.id = c.agent_profile_id and a.auth_user_id is not null;
    end if;
  elsif not exists (select from pg_constraint where conrelid='public."Call"'::regclass
      and conname='call_staff_auth_fk' and confrelid='auth.users'::regclass) then
    raise exception 'Unexpected assignment schema. Inspect before migrating.';
  end if;
end $$;
create index if not exists call_staff_auth_time on public."Call"(agent_id, started_at desc);

create or replace function public.save_demo_call(p_room text, p_started_at timestamptz, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_room is null or p_room !~ '^helpbox-demo-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
     or p_started_at is null then raise exception 'Invalid demo call'; end if;

  if p_user is not null and not exists (
    select from auth.users u where u.id = p_user and u.email_confirmed_at is not null
      and u.deleted_at is null and not coalesce(u.is_anonymous,false)
      and (u.banned_until is null or u.banned_until <= now())
      and u.raw_app_meta_data->'staff' = 'true'::jsonb
  ) then raise exception 'Staff access required' using errcode = '42501'; end if;

  insert into public."Call"(room_name, started_at) values (p_room, p_started_at)
    on conflict (room_name) do nothing;
  if p_user is not null then
    update public."Call" set agent_id = p_user, assigned_at = greatest(started_at, now())
      where room_name = p_room and ended_at is null and agent_id is distinct from p_user;
  end if;
end $$;
revoke all on function public.save_demo_call(text,timestamptz,uuid) from public, anon, authenticated;
grant execute on function public.save_demo_call(text,timestamptz,uuid) to service_role;
notify pgrst, 'reload schema';
commit;
