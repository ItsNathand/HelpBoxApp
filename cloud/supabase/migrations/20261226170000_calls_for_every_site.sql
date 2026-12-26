-- SNCF and Via save their calls like Demo. Each Worker closes only its own site's calls.
-- The previous Worker keeps working: its calls to these functions are unchanged.
begin;
set local lock_timeout = '5s';

create or replace function public.save_demo_call(p_room text, p_started_at timestamptz, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_room is null or p_room !~ '^helpbox-(demo|test|via)-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$'
     or p_started_at is null then raise exception 'Invalid call'; end if;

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

create or replace function public.end_demo_calls(p_rooms text[], p_ended_at timestamptz)
returns void language sql security definer set search_path = '' as $$
  update public."Call" set ended_at = greatest(started_at, assigned_at, p_ended_at)
  where room_name = any(p_rooms) and ended_at is null and p_ended_at is not null;
$$;

drop function public.reconcile_demo_calls(text[], timestamptz);
create function public.reconcile_demo_calls(p_active text[], p_checked_at timestamptz, p_prefix text default 'helpbox-demo-')
returns void language sql security definer set search_path = '' as $$
  update public."Call" set ended_at = greatest(started_at, assigned_at, p_checked_at)
  where p_prefix in ('helpbox-demo-', 'helpbox-test-', 'helpbox-via-')
    and starts_with(room_name, p_prefix) and ended_at is null
    and started_at < p_checked_at - interval '1 minute'
    and not (room_name = any(p_active));
$$;

revoke all on function public.save_demo_call(text,timestamptz,uuid), public.end_demo_calls(text[],timestamptz),
  public.reconcile_demo_calls(text[],timestamptz,text) from public, anon, authenticated;
grant execute on function public.save_demo_call(text,timestamptz,uuid), public.end_demo_calls(text[],timestamptz),
  public.reconcile_demo_calls(text[],timestamptz,text) to service_role;
notify pgrst, 'reload schema';
commit;
