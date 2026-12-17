-- Daily numbers for the admin dashboard, counted in the database: the API returns at most 1000 rows, and a busy
-- month has far more download events than that. Days with nothing still appear, as zeros, so charts have no gaps.
create or replace function public.admin_daily_activity(p_since timestamptz)
returns table (day date, downloads bigint, prints bigint, signups bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select generate_series(p_since::date, current_date, interval '1 day')::date as day
  ),
  events as (
    select created_at::date as day,
      count(*) filter (where kind = 'download') as downloads,
      count(*) filter (where kind = 'print') as prints
    from public.template_download_events
    where created_at >= p_since::date
    group by 1
  ),
  joined as (
    select created_at::date as day, count(*) as signups
    from public.user_profiles
    where created_at >= p_since::date
    group by 1
  )
  select d.day, coalesce(e.downloads, 0), coalesce(e.prints, 0), coalesce(j.signups, 0)
  from days d
  left join events e on e.day = d.day
  left join joined j on j.day = d.day
  order by d.day;
$$;

revoke all on function public.admin_daily_activity(timestamptz) from public, anon, authenticated;
grant execute on function public.admin_daily_activity(timestamptz) to service_role;
