-- Two paper sizes. A craft's file (templates.printable_path) is its A4 one; a craft can now also have a US Letter one.
-- Crafts without it give their A4 file to everyone.
alter table public.templates
  add column if not exists printable_path_letter text;

-- The size someone prints on, kept with their account so it is the same on every device. Null: never chosen, and
-- the app goes by where they are.
alter table public.user_profiles
  add column if not exists paper_size text check (paper_size is null or paper_size in ('a4', 'letter'));

-- Which file was given, to see how many people use each size. Everything recorded before this was A4.
alter table public.template_download_events
  add column if not exists paper_size text not null default 'a4' check (paper_size in ('a4', 'letter'));
