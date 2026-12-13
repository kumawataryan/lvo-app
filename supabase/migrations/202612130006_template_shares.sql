-- How many people shared each craft, shown on the craft's page. One row per person and craft, so sharing the same
-- craft again never raises the number. `sharer` is a scrambled code made by the server: it cannot be read back as a
-- person. Likes and downloads already have their own tables and need nothing new.
create table if not exists public.template_shares (
  template_id uuid not null references public.templates(id) on delete cascade,
  sharer text not null check (char_length(sharer) = 64),
  created_at timestamptz not null default now(),
  primary key (template_id, sharer)
);

-- Read and written by the server only.
alter table public.template_shares enable row level security;
revoke all on public.template_shares from public, anon, authenticated;
grant select, insert on public.template_shares to service_role;
