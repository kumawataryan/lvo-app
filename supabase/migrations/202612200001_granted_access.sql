-- Full access given by hand from the admin (Subscriptions > Given free): to a friend, a partner, someone who had
-- trouble paying. One row a person, holding the day it ends; giving more moves that day. Read next to paid plans,
-- free trials and Instagram access when the site decides who is subscribed (lib/payments/repository.ts).
-- Only the server reads and writes it, with the service role: there are no policies for visitors.

create table public.granted_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_until timestamptz not null,
  -- Why it was given, for the team's own memory.
  note text check (note is null or char_length(note) <= 300),
  -- The admin who gave it last. Kept if their account is deleted.
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index granted_access_until_idx on public.granted_access (access_until);

alter table public.granted_access enable row level security;
