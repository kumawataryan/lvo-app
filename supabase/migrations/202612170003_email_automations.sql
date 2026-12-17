-- On/off switches for the built-in automatic emails (welcome, trial reminders, plan reminders...). No row means on.
create table public.email_automation_settings (
  key text primary key,
  enabled boolean not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- Automatic emails the team writes in the admin dashboard, sent by the daily job when someone matches the trigger.
create table public.email_automations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  trigger text not null check (trigger in ('before_renewal', 'after_signup_no_plan', 'after_purchase', 'trial_day', 'inactive_subscriber', 'inactive_free')),
  days integer not null check (days between 0 and 365),
  subject text not null,
  heading text not null default '',
  message text not null,
  cta_label text not null default '',
  cta_href text not null default '',
  enabled boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who got which automatic email, so nobody gets it twice. "period" lets a repeating moment (each renewal, each
-- spell of inactivity) count separately; it is '' for once-ever emails.
create table public.email_automation_sends (
  automation_id uuid not null references public.email_automations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  period text not null default '',
  sent_at timestamptz not null default now(),
  primary key (automation_id, user_id, period)
);

create index email_automation_sends_sent_at_idx on public.email_automation_sends (automation_id, sent_at desc);

-- Written and read only by the server (service role).
alter table public.email_automation_settings enable row level security;
alter table public.email_automations enable row level security;
alter table public.email_automation_sends enable row level security;
revoke all on table public.email_automation_settings from anon, authenticated;
revoke all on table public.email_automations from anon, authenticated;
revoke all on table public.email_automation_sends from anon, authenticated;
