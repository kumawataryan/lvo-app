-- Public links to collections, and invites that give both people extra free downloads.
-- Everything here is read and written by the server only (service role).

-- A collection its owner has made a public link for. No row, no link: deleting the row ends the sharing.
create table public.collection_shares (
  collection_id uuid primary key references public.template_collections(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]{12}$'),
  -- A child's collection carries the child's name, which is never shown to others, even after that child is removed.
  hide_name boolean not null default false,
  created_at timestamptz not null default now()
);
create index collection_shares_user_id_idx on public.collection_shares (user_id);

-- The code in a person's invite link. It says nothing about who they are.
create table public.invite_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{8}$'),
  created_at timestamptz not null default now()
);

-- Who joined through whose link, and what kind of link it was. One row per new person.
create table public.invites (
  invitee_id uuid primary key references auth.users(id) on delete cascade,
  inviter_id uuid references auth.users(id) on delete set null,
  source text not null check (source in ('invite', 'collection', 'set')),
  -- False once the inviter had reached the most rewards one person can earn.
  inviter_rewarded boolean not null,
  created_at timestamptz not null default now(),
  check (inviter_id is distinct from invitee_id)
);
create index invites_inviter_id_idx on public.invites (inviter_id);

-- Extra free downloads a person still has. They do not expire, and are used once the day's free ones are gone.
create table public.bonus_downloads (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

alter table public.collection_shares enable row level security;
alter table public.invite_codes enable row level security;
alter table public.invites enable row level security;
alter table public.bonus_downloads enable row level security;
revoke all on table public.collection_shares, public.invite_codes, public.invites, public.bonus_downloads from anon, authenticated;
grant select, insert, update, delete on table public.collection_shares, public.invite_codes, public.invites, public.bonus_downloads to service_role;

-- Counts a new person as invited and gives both sides their extra downloads. False when it does not apply: an unknown
-- code, their own code, an older account, an unconfirmed email, setup not finished, or already counted.
create or replace function public.accept_invite(p_invitee uuid, p_code text, p_source text, p_bonus integer, p_max_rewards integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  inviter uuid;
  rewarded boolean;
begin
  select user_id into inviter from public.invite_codes where code = p_code;
  if inviter is null or inviter = p_invitee then return false; end if;
  if not exists (select 1 from auth.users where id = p_invitee and created_at > now() - interval '7 days' and email_confirmed_at is not null) then return false; end if;
  if not exists (select 1 from public.user_profiles where user_id = p_invitee and onboarding_completed_at is not null) then return false; end if;

  -- One at a time per inviter, so friends joining at the same moment cannot pass the limit together.
  perform pg_advisory_xact_lock(hashtextextended('invite:' || inviter::text, 0));
  select count(*) < p_max_rewards into rewarded from public.invites where inviter_id = inviter and inviter_rewarded;
  insert into public.invites (invitee_id, inviter_id, source, inviter_rewarded) values (p_invitee, inviter, p_source, rewarded)
  on conflict (invitee_id) do nothing;
  if not found then return false; end if;

  insert into public.bonus_downloads as b (user_id, balance)
  select person, p_bonus from unnest(case when rewarded then array[p_invitee, inviter] else array[p_invitee] end) as person
  on conflict (user_id) do update set balance = b.balance + excluded.balance, updated_at = now();
  return true;
end;
$$;

-- Takes the place of use_free_download (kept for the version of the site that is live while this one is released):
-- once the day's free downloads are used up, an extra one is used instead.
create or replace function public.use_free_or_bonus_download(p_user_id uuid, p_template_id uuid, p_day date, p_limit integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  used integer;
  bonus integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select count(*) into used from public.free_daily_downloads where user_id = p_user_id and day = p_day;
  bonus := coalesce((select balance from public.bonus_downloads where user_id = p_user_id), 0);
  if exists (select 1 from public.free_daily_downloads where user_id = p_user_id and day = p_day and template_id = p_template_id) then
    return jsonb_build_object('allowed', true, 'used', used, 'bonus', bonus);
  end if;
  if used >= p_limit then
    update public.bonus_downloads set balance = balance - 1, updated_at = now() where user_id = p_user_id and balance > 0 returning balance into bonus;
    if not found then return jsonb_build_object('allowed', false, 'used', used, 'bonus', 0); end if;
  end if;
  insert into public.free_daily_downloads (user_id, day, template_id) values (p_user_id, p_day, p_template_id);
  return jsonb_build_object('allowed', true, 'used', used + 1, 'bonus', bonus);
end;
$$;

revoke all on function public.accept_invite(uuid, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.use_free_or_bonus_download(uuid, uuid, date, integer) from public, anon, authenticated;
grant execute on function public.accept_invite(uuid, text, text, integer, integer) to service_role;
grant execute on function public.use_free_or_bonus_download(uuid, uuid, date, integer) to service_role;
