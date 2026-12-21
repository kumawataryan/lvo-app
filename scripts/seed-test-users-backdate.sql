-- Spreads when the test accounts (scripts/seed-test-users.mjs) joined over the time since 1 September 2026, more of
-- them lately than at the start, so what they did can be dated across the months instead of all today. Each account
-- always gets the same day (it is worked out from its address). Run it in the SQL editor, then run the script with --activity.
with joined as (
  select id,
    timestamptz '2026-09-01 00:00+00'
      + (now() - timestamptz '2026-09-01 00:00+00') * sqrt((('x' || substr(md5(email), 1, 8))::bit(32)::bigint) / 4294967295.0) as at
  from auth.users
  where email like '%@seed.lovely.test'
), accounts as (
  update auth.users u set created_at = j.at, email_confirmed_at = j.at + interval '2 minutes', updated_at = j.at + interval '2 minutes'
  from joined j where u.id = j.id
), identities as (
  update auth.identities i set created_at = j.at, updated_at = j.at
  from joined j where i.user_id = j.id
), sources as (
  update public.user_acquisition a set created_at = j.at, first_seen_at = j.at - interval '1 day' * (('x' || substr(md5(j.id::text), 1, 4))::bit(16)::int / 65535.0 * 3)
  from joined j where a.user_id = j.id
)
update public.user_profiles p set created_at = j.at,
  onboarding_completed_at = case when p.onboarding_completed_at is null then null else j.at + interval '4 minutes' end
from joined j where p.user_id = j.id;
