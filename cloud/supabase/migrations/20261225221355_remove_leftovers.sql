-- Remove columns nothing uses. agent_profile_id pointed to the deleted Agent table.
begin;
set local lock_timeout = '5s';
do $$
begin
  if exists (select from public."Call" where public_notes is not null) then
    raise exception 'public_notes holds data. Inspect before migrating.';
  end if;
end $$;
-- Also drops call_agent_time, the index on agent_profile_id.
alter table public."Call" drop column public_notes, drop column agent_profile_id;
notify pgrst, 'reload schema';
commit;
