-- Access for people who subscribe to @followlvo on Instagram. Instagram has no API for paid subscribers, so an
-- admin checks each request by hand (subscriber badge + the code the user DMs) and approves it here.
-- One row per website account. All writes go through the server with the service role.
create table public.instagram_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Lowercase, without "@".
  ig_username text not null check (ig_username ~ '^[a-z0-9._]{1,30}$'),
  -- Short code the user DMs to prove they own the Instagram account, e.g. LVO-7K4M9Q.
  code text not null unique,
  -- started: picked a username but hasn't confirmed sending the DM yet (not shown to admins).
  -- pending: waiting for an admin. approved: access_until is set. rejected: see reject_reason.
  status text not null default 'started' check (status in ('started', 'pending', 'approved', 'rejected')),
  access_until timestamptz,
  reject_reason text,
  requested_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  -- The access_until value we last sent an "ending soon" email for, so each period gets one reminder.
  expiry_reminder_for timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- An Instagram account can unlock only one website account. Abandoned ("started") and rejected rows don't hold it.
create unique index instagram_subscriptions_username_claimed_idx
  on public.instagram_subscriptions (ig_username)
  where status in ('pending', 'approved');

create index instagram_subscriptions_status_idx on public.instagram_subscriptions (status, requested_at);
create index instagram_subscriptions_access_until_idx on public.instagram_subscriptions (access_until) where status = 'approved';

create trigger instagram_subscriptions_set_updated_at before update on public.instagram_subscriptions
for each row execute function public.set_updated_at();

alter table public.instagram_subscriptions enable row level security;

revoke all on table public.instagram_subscriptions from anon, authenticated;
grant select on table public.instagram_subscriptions to authenticated;

create policy "Users read their Instagram subscription" on public.instagram_subscriptions
for select to authenticated
using (user_id = auth.uid());
