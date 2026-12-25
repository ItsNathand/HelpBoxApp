-- Passenger documents are kept for 30 days. The Demo Worker asks for expired ones
-- every hour and deletes them through the Storage API, which also removes the file itself.
begin;
create function public.expired_call_files() returns setof text
language sql stable security definer set search_path = '' as $$
  select name from storage.objects
  where bucket_id = 'calls' and created_at < now() - interval '30 days'
  order by created_at limit 100;
$$;
revoke all on function public.expired_call_files() from public, anon, authenticated;
grant execute on function public.expired_call_files() to service_role;
notify pgrst, 'reload schema';
commit;
