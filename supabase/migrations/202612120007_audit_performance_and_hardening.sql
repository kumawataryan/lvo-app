-- From the December 2026 site audit (Supabase advisors). Safe to run more than once.

-- 1. Internal functions should not be callable through the public API. Triggers keep working: firing a trigger
--    does not need EXECUTE, and the trigger function calls the helper as its owner.
revoke execute on function public.refresh_template_search_text(uuid) from public, anon, authenticated;
revoke execute on function public.refresh_template_search_text_trigger() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 2. Row-level security: `auth.uid()` written bare is worked out again for every row. Wrapped in a sub-select it is
--    worked out once per query. The rules themselves are unchanged.
alter policy "Users read their own trial" on public.free_trials using (user_id = (select auth.uid()));
alter policy "Users read their Instagram subscription" on public.instagram_subscriptions using (user_id = (select auth.uid()));
alter policy "Users manage their kids" on public.kids using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users read their purchases" on public.purchases using (user_id = (select auth.uid()));
alter policy "Users manage their collections" on public.template_collections using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users read their own downloads" on public.template_downloads using (user_id = (select auth.uid()));
alter policy "Users manage their likes" on public.template_likes using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Users manage their profile" on public.user_profiles using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "Admins manage affiliate products" on public.affiliate_products
  using ((((select auth.jwt()) -> 'app_metadata') ->> 'role') = 'admin')
  with check ((((select auth.jwt()) -> 'app_metadata') ->> 'role') = 'admin');
alter policy "Users read their collection items" on public.template_collection_items
  using (exists (select 1 from public.template_collections c where c.id = template_collection_items.collection_id and c.user_id = (select auth.uid())));
alter policy "Users add their collection items" on public.template_collection_items
  with check (exists (select 1 from public.template_collections c where c.id = template_collection_items.collection_id and c.user_id = (select auth.uid())));
alter policy "Users remove their collection items" on public.template_collection_items
  using (exists (select 1 from public.template_collections c where c.id = template_collection_items.collection_id and c.user_id = (select auth.uid())));
alter policy "Contributors can create templates" on public.templates
  with check (public.can_manage_templates() and created_by = (select auth.uid()));
alter policy "Template managers can assign tags" on public.template_tag_assignments
  with check (public.can_manage_templates() and exists (select 1 from public.templates t where t.id = template_tag_assignments.template_id and t.created_by = (select auth.uid())));
alter policy "Template managers can remove tags" on public.template_tag_assignments
  using (public.can_manage_templates() and exists (select 1 from public.templates t where t.id = template_tag_assignments.template_id and t.created_by = (select auth.uid())));

-- 3. Foreign keys without an index: deleting a template (or an affiliate product, a supply) had to scan these tables.
create index if not exists free_daily_downloads_template_id_idx on public.free_daily_downloads (template_id);
create index if not exists instagram_subscriptions_reviewed_by_idx on public.instagram_subscriptions (reviewed_by);
create index if not exists push_deliveries_template_id_idx on public.push_deliveries (template_id);
create index if not exists template_affiliate_products_affiliate_product_id_idx on public.template_affiliate_products (affiliate_product_id);
create index if not exists template_download_events_template_id_idx on public.template_download_events (template_id);
create index if not exists template_downloads_template_id_idx on public.template_downloads (template_id);
create index if not exists template_likes_template_id_idx on public.template_likes (template_id);
create index if not exists template_sets_created_by_idx on public.template_sets (created_by);
create index if not exists template_similar_similar_template_id_idx on public.template_similar (similar_template_id);
create index if not exists template_supplies_supply_id_idx on public.template_supplies (supply_id);
