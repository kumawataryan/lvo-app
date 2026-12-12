-- The onboarding step a person has reached, saved as they go, so a reload, another browser or another device
-- continues from there. Null before they start; left as it is once onboarding is finished.
alter table public.user_profiles
  add column onboarding_step text check (onboarding_step is null or onboarding_step in ('role', 'details', 'value', 'premium', 'stay', 'welcome'));
