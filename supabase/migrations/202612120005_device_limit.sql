-- An account can be signed in on 2 devices at a time. Every sign-in is a row in auth.sessions; the 2 oldest
-- ones hold the account's slots. A third sign-in works, but that device can't use the app until one of the
-- other devices is signed out (a slot frees up the moment a row is deleted).

-- The signed-in user's devices, oldest first. has_slot says which ones may use the app.
create or replace function public.device_sessions()
returns table (id uuid, user_agent text, created_at timestamptz, last_active_at timestamptz, is_current boolean, has_slot boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.user_agent,
    s.created_at,
    greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'utc'),
    s.id::text = coalesce(auth.jwt() ->> 'session_id', ''),
    row_number() over (order by s.created_at, s.id) <= 2
  from auth.sessions s
  where s.user_id = auth.uid() and (s.not_after is null or s.not_after > now())
  order by s.created_at, s.id;
$$;

-- Where the calling device stands: 'ok' (has a slot), 'over_limit' (signed in, but both slots are taken),
-- or 'gone' (its sign-in was ended from another device).
create or replace function public.device_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when d.has_slot then 'ok' else 'over_limit' end from public.device_sessions() d where d.is_current),
    'gone'
  );
$$;

-- Signs one of the caller's own devices out.
create or replace function public.sign_out_device(p_session_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.sessions where id = p_session_id and user_id = auth.uid();
$$;

revoke all on function public.device_sessions() from public, anon;
revoke all on function public.device_status() from public, anon;
revoke all on function public.sign_out_device(uuid) from public, anon;
grant execute on function public.device_sessions() to authenticated;
grant execute on function public.device_status() to authenticated;
grant execute on function public.sign_out_device(uuid) to authenticated;
