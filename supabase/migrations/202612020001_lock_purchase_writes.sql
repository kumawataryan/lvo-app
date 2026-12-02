-- Signed-in users could insert their own purchases with any status (e.g. an "active" lifetime plan) and so
-- unlock everything for free. Purchases are now written only by the server with the service role.
drop policy if exists "Users create their purchases" on public.purchases;
revoke insert, update, delete, truncate on table public.purchases from anon, authenticated;
