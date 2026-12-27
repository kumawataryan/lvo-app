import "server-only";

import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import type { AffiliateProductOption } from "@/lib/templates/affiliate";
import type { SimilarTemplateOption } from "@/lib/templates/similar";
import { readTranslations, type ContentI18n } from "@/lib/content/localize";
import type { TemplateQuery } from "@/lib/templates/page-query";
import { ALL_TEMPLATE_CATEGORIES, type AffiliateProductLink, type PublishedTemplate, type TemplateCategory, type TemplateDifficulty, type TemplateGender } from "@/lib/templates/types";

type TemplateRow = {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  meta_title?: string | null;
  meta_description?: string | null;
  duration_minutes: number;
  download_count?: number | null;
  minimum_age?: number | null;
  maximum_age?: number | null;
  gender?: TemplateGender | null;
  difficulty: TemplateDifficulty;
  video_path: string | null;
  video_embed_url: string | null;
  thumbnail_path: string | null;
  printable_path: string | null;
  is_featured: boolean;
  is_free: boolean;
  sort_order: number;
  published_at: string;
  translations?: unknown;
  category?: { id: string; name: string; slug: string; parent_id?: string | null; translations?: unknown };
  category_assignments?: Array<{
    is_primary: boolean;
    sort_order: number;
    category: { id: string; name: string; slug: string; parent_id?: string | null; translations?: unknown };
  }>;
  gallery_images: Array<{ id: string; storage_path: string; alt_text: string; sort_order: number }>;
  template_supplies: Array<{
    quantity: string | null;
    notes: string | null;
    sort_order: number;
    supply: { id: string; name: string; icon: string | null; translations?: unknown };
  }>;
  template_specs?: Array<{ label: string; value: string; sort_order: number }>;
  template_similar?: Array<{ sort_order: number; similar_template_id: string }>;
  template_affiliate_products?: Array<{
    sort_order: number;
    affiliate_product: { id: string; name: string; short_name: string; image_path: string; affiliate_url: string; is_active: boolean } | null;
  }>;
  tag_assignments?: Array<{ tag: { id: string; name: string; slug: string; translations?: unknown } }>;
};

export type TemplateTag = { id: string; name: string; slug: string; i18n?: ContentI18n };

const templateBaseFields = `
  id,
  slug,
  title,
  short_description,
  meta_title,
  meta_description,
  duration_minutes,
  difficulty,
  download_count,
  video_path,
  video_embed_url,
  thumbnail_path,
  printable_path,
  is_featured,
  is_free,
  sort_order,
  published_at,
  translations,
`;

const templateFields = `${templateBaseFields}
  minimum_age,
  maximum_age,
  gender,
`;

const templateRelations = `
  gallery_images:template_gallery_images(id, storage_path, alt_text, sort_order),
  template_supplies(quantity, notes, sort_order, supply:supplies(id, name, icon, translations)),
  template_specs(label, value, sort_order),
  template_affiliate_products(sort_order, affiliate_product:affiliate_products(id, name, short_name, image_path, affiliate_url, is_active)),
  template_similar!template_id(sort_order, similar_template_id),
  tag_assignments:template_tag_assignments(tag:template_tags(id, name, slug, translations))
`;

const templateSelection = `${templateFields}
  category_assignments:template_category_assignments!inner(
    is_primary,
    sort_order,
    category:template_categories!inner(id, name, slug, parent_id, translations)
  ),
  ${templateRelations}
`;

const legacyTemplateSelection = `${templateFields}
  category:template_categories!inner(id, name, slug, translations),
  ${templateRelations}
`;

const templateSelectionWithoutAge = `${templateBaseFields}
  category_assignments:template_category_assignments!inner(
    is_primary,
    sort_order,
    category:template_categories!inner(id, name, slug, parent_id, translations)
  ),
  ${templateRelations}
`;

const legacyTemplateSelectionWithoutAge = `${templateBaseFields}
  category:template_categories!inner(id, name, slug, translations),
  ${templateRelations}
`;

export function publicMediaUrl(path: string | null) {
  if (!path) return null;
  if (path.startsWith("/lvo-files/")) return `/api/dropbox/content?path=${encodeURIComponent(path)}`;
  const supabase = createSupabaseServerClient();
  return supabase.storage.from("template-media").getPublicUrl(path).data.publicUrl;
}

// Seeded products point at files in /public; uploaded ones live in the template-media bucket.
export function affiliateImageUrl(path: string | null) {
  if (!path) return null;
  if (path.startsWith("/affiliate/")) return path;
  return publicMediaUrl(path);
}

export function toAffiliateProductLink(product: { id: string; name: string; short_name: string; image_path: string; affiliate_url: string }): AffiliateProductLink {
  return {
    id: product.id,
    name: product.name,
    shortName: product.short_name,
    imageUrl: affiliateImageUrl(product.image_path),
    href: product.affiliate_url,
  };
}

function mapTemplate(row: TemplateRow): PublishedTemplate {
  const category = [...(row.category_assignments ?? [])]
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0]?.category ?? row.category;

  if (!category) throw new Error(`Template ${row.slug} has no category assignment.`);
  const assignedCategories = row.category_assignments?.map((assignment) => assignment.category) ?? [category];
  const categoryIds = [...new Set(assignedCategories.map((assigned) => assigned.id))];
  const categoryRootIds = [...new Set(assignedCategories.map((assigned) => assigned.parent_id ?? assigned.id))];
  // Tags keep their English names (their links are built from them); the translated ones travel beside them.
  const tagI18n: ContentI18n = {};
  for (const { tag } of row.tag_assignments ?? []) {
    for (const [locale, fields] of Object.entries(readTranslations(tag.translations) ?? {})) (tagI18n[locale] ??= {})[tag.name] = fields.name;
  }
  // A card is loaded without its description, so it does not carry the translated one either.
  const i18n = readTranslations(row.translations, row.short_description ? undefined : ["title"]);
  return {
    ...(i18n ? { i18n } : {}),
    ...(Object.keys(tagI18n).length ? { tagI18n } : {}),
    id: row.id,
    slug: row.slug,
    title: row.title,
    shortDescription: row.short_description,
    metaTitle: row.meta_title ?? null,
    metaDescription: row.meta_description ?? null,
    durationMinutes: row.duration_minutes,
    downloadCount: row.download_count ?? 0,
    minimumAge: row.minimum_age ?? null,
    maximumAge: row.maximum_age ?? null,
    gender: row.gender ?? null,
    difficulty: row.difficulty,
    videoUrl: publicMediaUrl(row.video_path),
    videoEmbedUrl: row.video_embed_url,
    thumbnailUrl: publicMediaUrl(row.thumbnail_path),
    hasPrintable: Boolean(row.printable_path),
    printableIsZip: (row.printable_path?.split(".").pop()?.toLowerCase() ?? "") === "zip",
    isFree: row.is_free,
    isFeatured: row.is_featured,
    sortOrder: row.sort_order,
    publishedAt: row.published_at,
    category: { id: category.id, name: category.name, slug: category.slug, parentId: category.parent_id, i18n: readTranslations(category.translations, ["name"]) },
    categoryIds,
    categoryRootIds,
    galleryImages: [...row.gallery_images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((image) => ({ id: image.id, url: publicMediaUrl(image.storage_path)!, altText: image.alt_text, sortOrder: image.sort_order })),
    supplies: [...row.template_supplies]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map(({ supply: { translations, ...supply }, ...item }) => ({ ...supply, i18n: readTranslations(translations), quantity: item.quantity, notes: item.notes, sortOrder: item.sort_order })),
    specs: [...(row.template_specs ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((spec) => ({ label: spec.label, value: spec.value, sortOrder: spec.sort_order })),
    similarTemplateIds: [...(row.template_similar ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((link) => link.similar_template_id),
    affiliateProducts: [...(row.template_affiliate_products ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .flatMap(({ affiliate_product: product }) => (product?.is_active ? [toAffiliateProductLink(product)] : [])),
    tags: (row.tag_assignments ?? []).map(({ tag }) => tag.name).sort((a, b) => a.localeCompare(b)),
  };
}

/** Every visible category, in display order. */
export async function listActiveCategoryRows(): Promise<TemplateCategory[]> {
  // "*" so this also works before the heading/subtext columns are added.
  const { data, error } = await createSupabaseServerClient()
    .from("template_categories")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });
  if (error) throw new Error(`Unable to load template categories: ${error.message}`);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: ALL_TEMPLATE_CATEGORIES.find((category) => category.slug === row.slug)?.icon,
    parentId: row.parent_id,
    heading: row.heading ?? null,
    subtext: row.subtext ?? null,
    i18n: readTranslations(row.translations),
  }));
}

// Only what a card shows. Joining everything else would make lists several times heavier.
const cardSelection = `
  id, slug, title, duration_minutes, difficulty, download_count, video_path, video_embed_url, thumbnail_path, printable_path,
  is_featured, is_free, sort_order, published_at, minimum_age, maximum_age, gender, translations,
  gallery_images:template_gallery_images(id, storage_path, alt_text, sort_order),
  category_assignments:template_category_assignments!inner(is_primary, sort_order, category:template_categories!inner(id, name, slug, parent_id, translations))
`;
// A second, separate join to filter by, so the filter doesn't hide a template's other categories.
const categoryFilterJoin = ", in_category:template_category_assignments!inner(category_id)";
// Leaves only the crafts that can be colored online.
const coloringFilterJoin = ", coloring:template_coloring!inner(template_id)";

function mapCard(row: Partial<TemplateRow>): PublishedTemplate {
  return mapTemplate({ short_description: "", template_supplies: [], ...row } as TemplateRow);
}

type CardQueryOptions = {
  offset: number;
  limit: number;
  categoryIds?: string[];
  /** For the popular sort: badge by template id. Badged templates come first, then the rest by downloads. */
  popularIds?: Map<string, string>;
};

/** One page of published cards, with the total number that match. */
export async function queryCards(query: TemplateQuery, { offset, limit, categoryIds, popularIds }: CardQueryOptions) {
  // Only the server may read which crafts can be colored. Its key passes over the rules of the tables, so what those
  // hold back from visitors is left out by hand: unpublished crafts, as always here, and hidden categories.
  const supabase = query.color ? createSupabaseServiceRoleClient() : createSupabaseServerClient();
  const now = new Date().toISOString();
  const build = () => {
    let request = supabase
      .from("templates")
      .select(cardSelection + (categoryIds ? categoryFilterJoin : "") + (query.color ? coloringFilterJoin : ""), { count: "exact" })
      .eq("status", "published")
      .lte("published_at", now);
    if (query.color) request = request.eq("category_assignments.category.is_active", true);
    if (categoryIds) request = request.in("in_category.category_id", categoryIds);
    if (query.free) request = request.eq("is_free", true);
    if (query.difficulty) request = request.eq("difficulty", query.difficulty);
    // Templates without an age or gender suit everyone, so they stay in every result.
    if (query.gender) request = request.or(`gender.is.null,gender.eq.${query.gender}`);
    if (query.ageMax !== undefined) request = request.or(`minimum_age.is.null,minimum_age.lte.${query.ageMax}`);
    if (query.ageMin !== undefined) request = request.or(`maximum_age.is.null,maximum_age.gte.${query.ageMin}`);
    return request;
  };
  const rowsOf = (data: unknown) => (data as Partial<TemplateRow>[]).map(mapCard);
  // Asking for a page past the end is an empty page, not an error.
  const check = (error: { code?: string; message: string } | null) => { if (error && error.code !== "PGRST103") throw new Error(`Unable to load templates: ${error.message}`); };

  const badged = [...(popularIds?.keys() ?? [])];
  let first: PublishedTemplate[] = [];
  if (badged.length) {
    const { data, error } = await build().in("id", badged);
    check(error);
    const rank = (id: string) => (popularIds!.get(id) === "Top 10 this week" ? 0 : 1);
    first = rowsOf(data ?? []).sort((a, b) => rank(a.id) - rank(b.id) || (b.downloadCount ?? 0) - (a.downloadCount ?? 0));
  }

  let rest = build();
  if (badged.length) rest = rest.not("id", "in", `(${badged.join(",")})`);
  if (query.sort === "popular") rest = rest.order("download_count", { ascending: false, nullsFirst: false });
  if (query.sort === "new") rest = rest.order("published_at", { ascending: false });
  const head = first.slice(offset, offset + limit);
  const restOffset = Math.max(0, offset - first.length);
  const restLimit = Math.max(1, limit - head.length);
  const { data, error, count } = await rest
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false })
    .order("id", { ascending: true })
    .range(restOffset, restOffset + restLimit - 1);
  check(error);
  return { templates: [...head, ...rowsOf(data ?? [])].slice(0, limit), total: first.length + (count ?? 0) };
}

/** Published templates in any of these categories, each counted once. */
export async function countPublishedInCategories(categoryIds: string[]) {
  const { count, error } = await createSupabaseServerClient()
    .from("templates")
    .select("id, in_category:template_category_assignments!inner(category_id)", { count: "exact", head: true })
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .in("in_category.category_id", categoryIds);
  if (error) throw new Error(`Unable to count templates: ${error.message}`);
  return count ?? 0;
}

/** Cards in feed order. Asked for in chunks, because ids travel in the request address. */
export async function listCardsByIds(ids: string[]): Promise<PublishedTemplate[]> {
  const unique = [...new Set(ids)];
  const chunks = Array.from({ length: Math.ceil(unique.length / 100) }, (_, index) => unique.slice(index * 100, index * 100 + 100));
  const supabase = createSupabaseServerClient();
  const results = await Promise.all(chunks.map(async (chunk) => {
    const { data, error } = await supabase.from("templates").select(cardSelection).in("id", chunk).eq("status", "published").lte("published_at", new Date().toISOString());
    if (error) throw new Error(`Unable to load templates: ${error.message}`);
    return (data as unknown as Partial<TemplateRow>[]).map(mapCard);
  }));
  return results.flat().sort((a, b) => a.sortOrder - b.sortOrder || b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id));
}

/** The first templates of a category (or of the whole site) with what ranking needs. Capped, so it costs the same at any size. */
export async function listRelatedCandidates(categoryId: string | null): Promise<PublishedTemplate[]> {
  const query = createSupabaseServerClient()
    .from("templates")
    .select(`${cardSelection}${categoryId ? categoryFilterJoin : ""}, template_supplies(quantity, notes, sort_order, supply:supplies(id, name, icon, translations)), tag_assignments:template_tag_assignments(tag:template_tags(id, name, slug, translations))`)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false })
    .limit(80);
  const { data, error } = await (categoryId ? query.eq("in_category.category_id", categoryId) : query);
  if (error) throw new Error(`Unable to load related templates: ${error.message}`);
  return (data as unknown as Partial<TemplateRow>[]).map(mapCard);
}

export async function getPublishedSlugById(id: string): Promise<string | null> {
  const { data, error } = await createSupabaseServerClient().from("templates").select("slug").eq("id", id).eq("status", "published").lte("published_at", new Date().toISOString()).maybeSingle();
  if (error) throw new Error(`Unable to load template: ${error.message}`);
  return data?.slug ?? null;
}

/** Template ids matching a search, best match first. */
export async function searchPublishedTemplateIds(query: string, limit: number): Promise<string[]> {
  const { data, error } = await createSupabaseServerClient().rpc("search_published_templates", { search_query: query, result_limit: limit, category_slug: null, featured_only: null });
  if (error) throw new Error(`Unable to search templates: ${error.message}`);
  return (data ?? []).map((match: { template_id: string }) => match.template_id);
}

export async function getTemplateTagBySlug(slug: string): Promise<TemplateTag | null> {
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.from("template_tags").select("id, name, slug, translations").eq("slug", slug).maybeSingle();
  if (error) throw new Error(`Unable to load template tag: ${error.message}`);
  return data ? { id: data.id, name: data.name, slug: data.slug, i18n: readTranslations(data.translations) } : null;
}

export async function listPublishedTemplatesByTag(tagSlug: string, options: { offset?: number; limit?: number } = {}) {
  const supabase = createSupabaseServerClient();
  const offset = Math.max(options.offset ?? 0, 0);
  const limit = Math.min(Math.max(options.limit ?? 40, 1), 100);
  const taggedSelection = templateSelection
    .replace("tag_assignments:template_tag_assignments(", "tag_assignments:template_tag_assignments!inner(")
    .replace("tag:template_tags(id, name, slug, translations)", "tag:template_tags!inner(id, name, slug, translations)");
  const { data, error, count } = await supabase
    .from("templates")
    .select(taggedSelection, { count: "exact" })
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .eq("tag_assignments.tag.slug", tagSlug)
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(`Unable to load tagged templates: ${error.message}`);
  return { templates: (data as unknown as TemplateRow[]).map(mapTemplate), total: count ?? 0 };
}

export type TemplateCategoryTrail = { category: TemplateCategory; parent: TemplateCategory | null };

export async function getPublishedTemplateBySlug(slug: string) {
  const supabase = createSupabaseServerClient();
  let { data, error } = await supabase
    .from("templates")
    .select(templateSelection)
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .maybeSingle();

  if (error) {
    ({ data, error } = await supabase
      .from("templates")
      .select(templateSelectionWithoutAge)
      .eq("slug", slug)
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .maybeSingle());
  }

  if (error) {
    ({ data, error } = await supabase
      .from("templates")
      .select(legacyTemplateSelection)
      .eq("slug", slug)
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .maybeSingle());
  }

  if (error) {
    ({ data, error } = await supabase
      .from("templates")
      .select(legacyTemplateSelectionWithoutAge)
      .eq("slug", slug)
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .maybeSingle());
  }

  if (error) throw new Error(`Unable to load template: ${error.message}`);
  return data ? mapTemplate(data as unknown as TemplateRow) : null;
}

// Active affiliate products that template authors can pick from.
export async function listActiveAffiliateProducts(): Promise<AffiliateProductOption[]> {
  // (type comes from ./affiliate)
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase
    .from("affiliate_products")
    .select("id, name, short_name, image_path")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw new Error(`Unable to load affiliate products: ${error.message}`);
  return (data ?? []).map((row) => ({ id: row.id, name: row.name, shortName: row.short_name, imageUrl: affiliateImageUrl(row.image_path) }));
}

// Published templates an author can pick as similar to another template.

/**
 * The current slug for an old template or category link, or null if there is no redirect (or the
 * target is no longer public). Before the slug_redirects migration is applied this simply returns null.
 */
export async function resolveSlugRedirect(kind: "template" | "category", oldSlug: string): Promise<string | null> {
  const supabase = createSupabaseServerClient();
  const [table, column] = kind === "template" ? ["templates", "template_id"] : ["template_categories", "category_id"];
  const { data, error } = await supabase
    .from("slug_redirects")
    .select(`target:${table}(slug)`)
    .eq("old_slug", oldSlug)
    .not(column, "is", null)
    .maybeSingle();
  if (error || !data) return null;
  const target = (data as unknown as { target: { slug: string } | Array<{ slug: string }> | null }).target;
  const slug = Array.isArray(target) ? target[0]?.slug : target?.slug;
  return slug && slug !== oldSlug ? slug : null;
}
