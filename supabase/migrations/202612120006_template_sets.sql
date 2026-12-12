-- Sets: a named group of templates in a fixed order (like a playlist), with one combined printable for the
-- whole set that subscribers can download or print at once.
create table public.template_sets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 400),
  -- The combined file for the whole set (Dropbox path). Null until one is uploaded.
  printable_path text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A template can be in several sets; position is its place inside this one.
create table public.template_set_items (
  set_id uuid not null references public.template_sets(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  position integer not null,
  primary key (set_id, template_id)
);
create index template_set_items_template_idx on public.template_set_items (template_id);

-- Only the server (service role) reads or writes sets; the app decides what visitors may see.
alter table public.template_sets enable row level security;
alter table public.template_set_items enable row level security;
revoke all on table public.template_sets, public.template_set_items from anon, authenticated;
