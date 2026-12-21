-- Test accounts (scripts/seed-test-users.mjs) and what they did are marked, so the admin dashboard can leave them out.
-- The pages people see still count them: that is what they are for. The account itself carries app_metadata.seed = true.
alter table public.user_profiles add column if not exists is_test boolean not null default false;
alter table public.template_downloads add column if not exists is_test boolean not null default false;
alter table public.template_download_events add column if not exists is_test boolean not null default false;

-- Test data added before these columns: accounts by their address, download events by the mark on their time.
update public.user_profiles set is_test = true
where not is_test and user_id in (select id from auth.users where email like '%@seed.lovely.test');
update public.template_downloads set is_test = true
where not is_test and user_id in (select id from auth.users where email like '%@seed.lovely.test');
update public.template_download_events set is_test = true
where not is_test and to_char(created_at, 'US') = '424242';

-- The dashboard's daily chart, without test data.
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
    where created_at >= p_since::date and not is_test
    group by 1
  ),
  joined as (
    select created_at::date as day, count(*) as signups
    from public.user_profiles
    where created_at >= p_since::date and not is_test
    group by 1
  )
  select d.day, coalesce(e.downloads, 0), coalesce(e.prints, 0), coalesce(j.signups, 0)
  from days d
  left join events e on e.day = d.day
  left join joined j on j.day = d.day
  order by d.day;
$$;

-- The dashboard's top crafts, without test data. get_top_downloaded_templates stays as it is: it decides the badges
-- people see, which go by the same numbers as the craft pages.
create or replace function public.admin_top_downloaded_templates(p_since timestamptz, p_limit integer)
returns table (template_id uuid, downloads bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select e.template_id, count(*)::bigint as downloads
  from public.template_download_events e
  where e.created_at >= p_since and not e.is_test
  group by e.template_id
  order by downloads desc
  limit p_limit;
$$;

revoke all on function public.admin_top_downloaded_templates(timestamptz, integer) from public, anon, authenticated;
grant execute on function public.admin_top_downloaded_templates(timestamptz, integer) to service_role;
