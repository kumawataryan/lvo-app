-- Onboarding asks who someone is: schools and "other" join parents and teachers.
alter table public.user_profiles drop constraint if exists user_profiles_role_check;
alter table public.user_profiles
  add constraint user_profiles_role_check check (role is null or role in ('parent', 'teacher', 'school', 'other'));
