alter table public.user_profiles
  add column role text check (role is null or role in ('parent', 'teacher'));
