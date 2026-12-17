-- "We made it!": a family marks a craft as made by one or more of their kids, optionally with a photo.
-- Stickers are worked out from these rows (lib/made/stickers.ts), so there is no sticker table to keep in step.

create table public.craft_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kid_id uuid not null references public.kids(id) on delete cascade,
  template_id uuid not null references public.templates(id) on delete cascade,
  -- "<user id>/<random id>.webp" in the private craft-photos bucket. Several kids who made it together share one photo.
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|jpg)$'),
  -- The family's own day (sent by the browser), so "made on a Saturday" means their Saturday.
  made_on date not null,
  created_at timestamptz not null default now(),
  -- Marking the same craft twice in a day counts once.
  unique (kid_id, template_id, made_on)
);

create index craft_completions_user_idx on public.craft_completions (user_id, made_on desc);
create index craft_completions_kid_idx on public.craft_completions (kid_id, made_on desc);

alter table public.craft_completions enable row level security;
grant select, insert, update, delete on public.craft_completions to authenticated;

create policy "Families read what they made" on public.craft_completions
for select to authenticated using (user_id = auth.uid());

create policy "Families mark crafts as made" on public.craft_completions
for insert to authenticated with check (
  user_id = auth.uid()
  -- Today, give or take time zones. Kept here, not as a column check, so old rows never fail one.
  and made_on between current_date - 2 and current_date + 2
  and exists (select 1 from public.kids where kids.id = kid_id and kids.user_id = auth.uid())
  and (photo_path is null or split_part(photo_path, '/', 1) = auth.uid()::text)
);

create policy "Families change what they made" on public.craft_completions
for update to authenticated using (user_id = auth.uid())
with check (user_id = auth.uid() and (photo_path is null or split_part(photo_path, '/', 1) = auth.uid()::text));

create policy "Families remove what they made" on public.craft_completions
for delete to authenticated using (user_id = auth.uid());

-- Photos of children: private. Each family reads and writes only its own folder; pages show them with signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('craft-photos', 'craft-photos', false, 5242880, array['image/webp', 'image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Families read their craft photos" on storage.objects
for select to authenticated using (bucket_id = 'craft-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Families upload craft photos" on storage.objects
for insert to authenticated with check (bucket_id = 'craft-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Families delete their craft photos" on storage.objects
for delete to authenticated using (bucket_id = 'craft-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Retention notifications already sent, so a cron that runs twice never sends twice, and nobody gets more than one a day.
create table public.push_sends (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('weekend_picks', 'holiday')),
  sent_on date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, sent_on)
);

-- Server only (service role): no policies.
alter table public.push_sends enable row level security;
