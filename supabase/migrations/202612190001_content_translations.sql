-- Texts in other languages, kept beside the English they translate.
--
-- Each table gets one "translations" column shaped like:
--   { "es": { "title": { "text": "…", "source": "the English it was made from", "edited": false } } }
--
--   text    what Spanish pages show.
--   source  the English at the time of translating. When it no longer matches the row, the translation is out of date.
--   edited  true once someone corrected it by hand, so automatic translation leaves it alone.
--
-- A field with no entry falls back to English. Adding a language needs no change here.

alter table public.templates add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.template_categories add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.template_sets add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.template_tags add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.supplies add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.craft_classes add column if not exists translations jsonb not null default '{}'::jsonb;
alter table public.games add column if not exists translations jsonb not null default '{}'::jsonb;

comment on column public.templates.translations is 'Per language: title, short_description, meta_title, meta_description. See 202612190001_content_translations.sql.';
comment on column public.template_categories.translations is 'Per language: name, heading, subtext.';
comment on column public.template_sets.translations is 'Per language: name, description.';
comment on column public.template_tags.translations is 'Per language: name.';
comment on column public.supplies.translations is 'Per language: name.';
comment on column public.craft_classes.translations is 'Per language: title.';
comment on column public.games.translations is 'Per language: title, description.';
