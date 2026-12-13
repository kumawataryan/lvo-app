-- Small, watermarked pictures of a craft's printable pages, shown on its page before someone downloads or subscribes.
-- `images` are files in the public template-media bucket; `page_count` is how many pages the printable really has.
create table if not exists public.template_previews (
  template_id uuid primary key references public.templates(id) on delete cascade,
  images text[] not null check (cardinality(images) between 1 and 6),
  page_count integer not null check (page_count > 0),
  updated_at timestamptz not null default now()
);

-- Read and written by the server only.
alter table public.template_previews enable row level security;
revoke all on public.template_previews from public, anon, authenticated;
grant select, insert, update, delete on public.template_previews to service_role;
