-- Free accounts get a few downloads a day. One row per template a free user downloaded on a given day;
-- downloading the same template again that day does not use another one.
create table public.free_daily_downloads (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  template_id uuid not null references public.templates(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, day, template_id)
);

-- Only the server (service role) reads or writes this table.
alter table public.free_daily_downloads enable row level security;
revoke all on table public.free_daily_downloads from anon, authenticated;

-- Uses one of the day's free downloads. Returns how many are used after this call, or -1 when the day's
-- limit is already reached. The lock stops two downloads at the same moment from both taking the last one.
create or replace function public.use_free_download(p_user_id uuid, p_template_id uuid, p_day date, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  used integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select count(*) into used from public.free_daily_downloads where user_id = p_user_id and day = p_day;
  if exists (select 1 from public.free_daily_downloads where user_id = p_user_id and day = p_day and template_id = p_template_id) then
    return used;
  end if;
  if used >= p_limit then
    return -1;
  end if;
  insert into public.free_daily_downloads (user_id, day, template_id) values (p_user_id, p_day, p_template_id);
  return used + 1;
end;
$$;

revoke all on function public.use_free_download(uuid, uuid, date, integer) from public, anon, authenticated;
grant execute on function public.use_free_download(uuid, uuid, date, integer) to service_role;
