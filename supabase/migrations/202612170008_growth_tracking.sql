-- Growth tracking for the admin dashboard. All three tables are written and read only by the server.

-- Where each account came from: the first visit's campaign tags (utm_*), the site that linked to it and the page it
-- landed on. Saved once, when the account is created, and only for visitors who accepted analytics cookies.
create table public.user_acquisition (
  user_id uuid primary key references auth.users(id) on delete cascade,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  referrer_host text,
  landing_path text,
  first_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- Steps on the way to paying that leave no other trace, kept the first time each person reaches them.
create table public.user_milestones (
  user_id uuid not null references auth.users(id) on delete cascade,
  milestone text not null check (milestone in ('plans_viewed', 'paywall_seen')),
  first_at timestamptz not null default now(),
  primary key (user_id, milestone)
);

-- Who each email from the admin's Email customers page went to, to see who bought afterwards.
create table public.email_campaign_recipients (
  campaign_id uuid not null references public.admin_email_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (campaign_id, user_id)
);

alter table public.user_acquisition enable row level security;
alter table public.user_milestones enable row level security;
alter table public.email_campaign_recipients enable row level security;
revoke all on table public.user_acquisition, public.user_milestones, public.email_campaign_recipients from anon, authenticated;
