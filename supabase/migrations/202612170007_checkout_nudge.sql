-- The "finish signing up" email for a checkout that was started but never paid is logged per checkout, like the other
-- plan emails, so it is never sent twice for the same one.
alter table public.subscription_email_log drop constraint if exists subscription_email_log_email_key_check;
alter table public.subscription_email_log add constraint subscription_email_log_email_key_check
  check (email_key in ('payment_failed', 'ending_7d', 'ending_1d', 'winback_30d', 'winback_60d', 'checkout_nudge'));
