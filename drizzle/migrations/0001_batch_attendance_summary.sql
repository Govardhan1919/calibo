create or replace function public.batch_attendance_summary()
returns table (batch_id uuid, present bigint, total bigint)
language sql stable security invoker set search_path = public as $$
  select a.batch_id, count(*) filter (where a.status = 'present'), count(*)
  from public.attendance a group by a.batch_id
$$;
revoke execute on function public.batch_attendance_summary() from public, anon;
grant execute on function public.batch_attendance_summary() to authenticated, service_role;