-- A push notification can go out with a dashboard email: what it says (automatic emails) and how many got it (sends).
alter table public.email_automations
  add column if not exists push_title text not null default '',
  add column if not exists push_body text not null default '';

alter table public.admin_email_campaigns
  add column if not exists pushed integer not null default 0;
