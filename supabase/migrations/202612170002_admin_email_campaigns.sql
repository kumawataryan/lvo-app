-- A record of each email the team sends to a group of customers from the admin dashboard. Written only by the server.
create table public.admin_email_campaigns (
  id uuid primary key default gen_random_uuid(),
  audience text not null,
  subject text not null,
  sent_by uuid references auth.users(id) on delete set null,
  sent_by_email text,
  recipients integer not null default 0,
  sent integer not null default 0,
  failed integer not null default 0,
  created_at timestamptz not null default now()
);

create index admin_email_campaigns_created_at_idx on public.admin_email_campaigns (created_at desc);

alter table public.admin_email_campaigns enable row level security;
revoke all on table public.admin_email_campaigns from anon, authenticated;
