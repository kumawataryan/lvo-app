-- Coloring sheets: crafts that can also be colored on the site (/color-online). A craft has a row only while "Color online" is
-- switched on in its form. Nothing that exists is changed, and no craft is switched on by this.
-- Its drawings are files in the private coloring-pages bucket: "<template id>/<set id>/<page>.<file type>", each with a
-- small one beside it ("<page>-small"). `pages` names them in their order: [{ "page": 1, "width": 1448, "height": 2048 }].
create table if not exists public.template_coloring (
  template_id uuid primary key references public.templates(id) on delete cascade,
  -- Another one for each save, so no browser or CDN shows the drawings of the file before.
  set_id uuid not null,
  file_type text not null check (file_type in ('webp', 'png')),
  pages jsonb not null check (jsonb_typeof(pages) = 'array' and pages <> '[]'::jsonb),
  updated_at timestamptz not null default now()
);

-- Read and written by the server only.
alter table public.template_coloring enable row level security;
revoke all on public.template_coloring from public, anon, authenticated;
grant select, insert, update, delete on public.template_coloring to service_role;

-- Private, without policies: the site itself checks who may open a drawing (app/api/coloring).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('coloring-pages', 'coloring-pages', false, 4194304, array['image/webp', 'image/png'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
