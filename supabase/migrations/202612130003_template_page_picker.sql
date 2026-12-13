-- Templates whose Print button first shows the pages, so people print only the ones they want.
-- Switched on per template in the template form. Off means Print prints the whole file, as before.
alter table public.templates
  add column if not exists page_picker boolean not null default false;
