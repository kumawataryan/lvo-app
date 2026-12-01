-- Indexes for paged feeds, so they stay fast with thousands of templates. Safe to run at any time.
create index if not exists templates_feed_idx on public.templates (sort_order, published_at desc, id) where status = 'published';
create index if not exists templates_newest_idx on public.templates (published_at desc, sort_order, id) where status = 'published';
create index if not exists templates_popular_idx on public.templates (download_count desc nulls last, sort_order, published_at desc, id) where status = 'published';
create index if not exists template_gallery_images_template_idx on public.template_gallery_images (template_id);
create index if not exists template_supplies_template_idx on public.template_supplies (template_id);
