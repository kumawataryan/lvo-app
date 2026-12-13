-- Tells prints from downloads, so a craft's page can show a number on each button. Everything recorded before this
-- is left as a download: which of those were prints was never kept. templates.download_count stays the two together.
alter table public.template_download_events
  add column if not exists kind text not null default 'download' check (kind in ('download', 'print'));
