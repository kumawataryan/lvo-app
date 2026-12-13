-- People with a plan have a daily limit too: so many premium crafts and, counted apart, so many free ones.
-- Their download history already holds every craft they got and when, so it is what is counted: no new table.
-- A craft they already have is always given again and is not counted.
create or replace function public.use_plan_download(p_user_id uuid, p_template_id uuid, p_since timestamptz, p_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  wants_free boolean;
  used_free integer;
  used_premium integer;
  is_allowed boolean;
begin
  -- One at a time per person, so many requests at the same moment cannot pass the limit together.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select coalesce(is_free, false) into wants_free from public.templates where id = p_template_id;
  select count(*) filter (where t.is_free), count(*) filter (where t.is_free is not true) into used_free, used_premium
  from public.template_downloads d join public.templates t on t.id = d.template_id
  where d.user_id = p_user_id and d.created_at >= p_since;

  is_allowed := exists (select 1 from public.template_downloads where user_id = p_user_id and template_id = p_template_id);
  if not is_allowed and (case when wants_free then used_free else used_premium end) < p_limit then
    insert into public.template_downloads (user_id, template_id) values (p_user_id, p_template_id);
    is_allowed := true;
    if wants_free then used_free := used_free + 1; else used_premium := used_premium + 1; end if;
  end if;
  return jsonb_build_object('allowed', is_allowed, 'free', wants_free, 'used_free', used_free, 'used_premium', used_premium);
end;
$$;

revoke all on function public.use_plan_download(uuid, uuid, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.use_plan_download(uuid, uuid, timestamptz, integer) to service_role;
