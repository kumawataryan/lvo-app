-- Old links for templates and categories. Whenever a slug changes, the old one is recorded here so
-- /t/<old> and /categories/<old> permanently redirect to the current page. Rows point at the record
-- (not at a slug), so several renames in a row still land on the latest link.

create table public.slug_redirects (
  id uuid primary key default gen_random_uuid(),
  old_slug text not null,
  template_id uuid references public.templates(id) on delete cascade,
  category_id uuid references public.template_categories(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint slug_redirects_one_target check ((template_id is null) <> (category_id is null))
);

create unique index slug_redirects_template_slug_idx on public.slug_redirects (old_slug) where template_id is not null;
create unique index slug_redirects_category_slug_idx on public.slug_redirects (old_slug) where category_id is not null;
create index slug_redirects_template_idx on public.slug_redirects (template_id);
create index slug_redirects_category_idx on public.slug_redirects (category_id);

alter table public.slug_redirects enable row level security;

-- Old slugs are already public URLs, so anyone may read them. Only the triggers below and the
-- service role (admin screens) write to this table.
revoke all on table public.slug_redirects from anon, authenticated;
grant select on table public.slug_redirects to anon, authenticated;
create policy "Slug redirects are public" on public.slug_redirects for select to anon, authenticated using (true);

create or replace function public.record_template_slug_redirect()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- A slug in use by a live template always wins over an old link with the same slug.
  delete from public.slug_redirects where template_id is not null and old_slug = new.slug;

  if tg_op = 'UPDATE' and old.slug is distinct from new.slug then
    insert into public.slug_redirects (old_slug, template_id)
    values (old.slug, new.id)
    on conflict (old_slug) where template_id is not null
    do update set template_id = excluded.template_id, created_at = now();
  end if;

  return new;
end;
$$;

create or replace function public.record_category_slug_redirect()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.slug_redirects where category_id is not null and old_slug = new.slug;

  if tg_op = 'UPDATE' and old.slug is distinct from new.slug then
    insert into public.slug_redirects (old_slug, category_id)
    values (old.slug, new.id)
    on conflict (old_slug) where category_id is not null
    do update set category_id = excluded.category_id, created_at = now();
  end if;

  return new;
end;
$$;

revoke all on function public.record_template_slug_redirect() from public, anon, authenticated;
revoke all on function public.record_category_slug_redirect() from public, anon, authenticated;

create trigger templates_record_slug_redirect
after insert or update of slug on public.templates
for each row execute function public.record_template_slug_redirect();

create trigger template_categories_record_slug_redirect
after insert or update of slug on public.template_categories
for each row execute function public.record_category_slug_redirect();
