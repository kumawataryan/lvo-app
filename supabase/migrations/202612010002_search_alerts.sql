-- Search totals (anonymous) and opt-in push alerts for new templates matching a device's searches.
-- Only the server (service role) can touch any of this.

-- What people search for. Deliberately holds no user, device or IP.
create table public.search_terms (
  term text not null check (char_length(term) between 3 and 80),
  day date not null default current_date,
  searches integer not null default 0,
  no_results integer not null default 0,
  primary key (term, day)
);

-- Devices that chose to be notified.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.search_alerts (
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  term text not null check (char_length(term) between 3 and 80),
  created_at timestamptz not null default now(),
  last_searched_at timestamptz not null default now(),
  primary key (subscription_id, term)
);

-- One row per device and template, so nobody is told about the same template twice.
create table public.push_deliveries (
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (subscription_id, template_id)
);

alter table public.search_terms enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.search_alerts enable row level security;
alter table public.push_deliveries enable row level security;
revoke all on table public.search_terms, public.push_subscriptions, public.search_alerts, public.push_deliveries from anon, authenticated;
grant all on table public.search_terms, public.push_subscriptions, public.search_alerts, public.push_deliveries to service_role;

-- Saves a term for a device that opted in, keeping its 30 most recent.
create function public.save_search_alert(p_endpoint text, p_term text)
returns void language plpgsql set search_path = '' as $$
declare
  device uuid;
begin
  select id into device from public.push_subscriptions where endpoint = p_endpoint;
  if device is null then return; end if;

  insert into public.search_alerts (subscription_id, term) values (device, p_term)
  on conflict (subscription_id, term) do update set last_searched_at = now();

  delete from public.search_alerts
  where subscription_id = device and term not in (
    select term from public.search_alerts where subscription_id = device
    order by last_searched_at desc, term limit 30
  );
end;
$$;

create function public.record_search(p_term text, p_found boolean, p_endpoint text default null)
returns void language plpgsql set search_path = '' as $$
begin
  insert into public.search_terms as totals (term, searches, no_results)
  values (p_term, 1, case when p_found then 0 else 1 end)
  on conflict (term, day) do update
  set searches = totals.searches + 1, no_results = totals.no_results + excluded.no_results;

  if p_endpoint is not null then perform public.save_search_alert(p_endpoint, p_term); end if;
end;
$$;

create function public.search_term_summary(p_days integer default 30)
returns table (term text, searches bigint, no_results bigint, last_day date, waiting bigint)
language sql stable set search_path = '' as $$
  select totals.term, sum(totals.searches), sum(totals.no_results), max(totals.day),
    (select count(*) from public.search_alerts alerts where alerts.term = totals.term)
  from public.search_terms totals
  where totals.day > current_date - p_days
  group by totals.term
  order by 2 desc, 1
  limit 300;
$$;

-- Devices with newly published templates matching something they searched for earlier. Stricter than site
-- search: every meaningful word must be in the template (allowing plurals and small typos).
create function public.pending_search_alerts(p_limit integer default 200)
returns table (subscription_id uuid, endpoint text, p256dh text, auth text, matches jsonb)
language sql stable set search_path = pg_catalog, extensions, public as $$
  with fresh as (
    select id, title, slug, search_text, search_vector, published_at from public.templates
    where status = 'published' and published_at <= now() and published_at > now() - interval '7 days'
  ),
  words as (
    select distinct alerts.term, word
    from public.search_alerts alerts,
      lateral regexp_split_to_table(lower(regexp_replace(alerts.term, '[^[:alnum:] ]+', ' ', 'g')), '\s+') as word
    where word <> '' and word not in ('a', 'an', 'and', 'at', 'by', 'for', 'from', 'how', 'in', 'my', 'of', 'on', 'or', 'the', 'to', 'with')
  ),
  hits as (
    select words.term, fresh.id as template_id
    from words cross join fresh
    group by words.term, fresh.id
    having bool_and(
      fresh.search_vector @@ plainto_tsquery('simple', words.word)
      or (char_length(words.word) > 3 and word_similarity(words.word, fresh.search_text) >= 0.65)
    )
  ),
  matched as (
    select distinct on (alerts.subscription_id, fresh.id)
      alerts.subscription_id, alerts.term, fresh.id, fresh.title, fresh.slug, fresh.published_at
    from hits
    join public.search_alerts alerts on alerts.term = hits.term
    join fresh on fresh.id = hits.template_id and fresh.published_at > alerts.created_at
    where not exists (
      select 1 from public.push_deliveries sent
      where sent.subscription_id = alerts.subscription_id and sent.template_id = fresh.id
    )
    order by alerts.subscription_id, fresh.id, alerts.last_searched_at desc
  )
  select devices.id, devices.endpoint, devices.p256dh, devices.auth,
    jsonb_agg(jsonb_build_object('id', matched.id, 'title', matched.title, 'slug', matched.slug, 'term', matched.term) order by matched.published_at desc)
  from matched join public.push_subscriptions devices on devices.id = matched.subscription_id
  group by devices.id
  order by devices.id
  limit p_limit;
$$;

revoke all on function public.save_search_alert(text, text), public.record_search(text, boolean, text),
  public.search_term_summary(integer), public.pending_search_alerts(integer) from public, anon, authenticated;
grant execute on function public.save_search_alert(text, text), public.record_search(text, boolean, text),
  public.search_term_summary(integer), public.pending_search_alerts(integer) to service_role;
