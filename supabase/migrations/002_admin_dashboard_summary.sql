-- Run manually after 001_init.sql to add the dimensions used by the admin dashboard.
drop function if exists public.events_summary(integer);

create function public.events_summary(days integer)
returns table (
  day date,
  name text,
  path text,
  label text,
  country text,
  referrer_host text,
  lang text,
  device text,
  event_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  return query
  select date_trunc('day', e.created_at)::date,
         e.name,
         e.path,
         e.label,
         e.country,
         e.referrer_host,
         e.lang,
         e.device,
         count(*)::bigint
  from public.events as e
  where e.created_at >= now() - make_interval(days => greatest(coalesce(days, 0), 0))
  group by date_trunc('day', e.created_at)::date,
           e.name,
           e.path,
           e.label,
           e.country,
           e.referrer_host,
           e.lang,
           e.device
  order by date_trunc('day', e.created_at)::date desc, e.name, e.path;
end;
$$;

revoke all on function public.events_summary(integer) from public;
grant execute on function public.events_summary(integer) to authenticated;
