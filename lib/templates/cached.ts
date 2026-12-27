import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";

import { setCover } from "@/lib/sets/types";

import { loadColoring } from "./coloring";
import type { ColorOnline } from "./coloring-shared";
import { getTemplateBadgeMap } from "./downloads";
import { PAGE_SIZE, type TemplateQuery } from "./page-query";
import { rankSimilarTemplates } from "./similar";
import {
  countPublishedInCategories, getPublishedTemplateBySlug, getPublishedSlugById, getTemplateTagBySlug, listActiveCategoryRows, listCardsByIds,
  listPublishedTemplatesByTag, listRelatedCandidates, queryCards, searchPublishedTemplateIds, type TemplateCategoryTrail,
} from "./repository";
import type { PublishedTemplate, TemplateCategory, TemplatePage } from "./types";

// Built to stay the same cost however many templates there are: nothing here loads them all. Small, shared things
// (categories, badges, first pages, one template) are cached on the server. Longer tails (filters, later pages,
// searches, related) are only cached by the CDN through the API's Cache-Control, so they don't fill the data cache.
// Writes refresh everything at once (revalidateTag("templates")), so entries can live for a day: each time one
// expires it is rebuilt by a function and written again, which is paid for. Errors are thrown, never cached as
// empty results.
const options = { revalidate: 86400, tags: ["templates"] };
// Download rankings change without anyone saving a template, so what carries them is refreshed more often.
const ranked = { revalidate: 21600, tags: ["templates"] };

const loadCategoryRows = unstable_cache(async () => listActiveCategoryRows(), ["category-rows-v3"], options);
const getCategoryRows = cache(() => loadCategoryRows());
// As entries, because a Map doesn't survive the cache.
const loadBadges = unstable_cache(async () => [...(await getTemplateBadgeMap())], ["badges-v1"], ranked);
const getBadges = cache(async () => new Map(await loadBadges().catch(() => [])));
const withBadges = (templates: PublishedTemplate[], badges: Map<string, string>) => templates.map((template) => ({ ...template, badge: badges.get(template.id) ?? null }));

/** A category's own id plus its visible subcategories. Null when there is no such category. */
async function categoryIdsFor(slug: string) {
  const rows = await getCategoryRows();
  const category = rows.find((row) => row.slug === slug);
  return category ? [category.id, ...rows.filter((row) => row.parentId === category.id).map((row) => row.id)] : null;
}

/** One page of cards, for the API. Not stored in the data cache (the CDN keeps the response). */
export async function listTemplatePage(query: TemplateQuery, offset: number): Promise<TemplatePage> {
  const [categoryIds, badges] = await Promise.all([query.category ? categoryIdsFor(query.category) : undefined, getBadges()]);
  if (categoryIds === null) return { data: [], total: 0, nextOffset: null };
  const { templates, total } = await queryCards(query, { offset, limit: PAGE_SIZE, categoryIds, popularIds: query.sort === "popular" ? badges : undefined });
  const next = offset + PAGE_SIZE;
  return { data: withBadges(templates, badges), total, nextOffset: next < total ? next : null };
}

const loadFirstPage = unstable_cache(async (category: string | null) => listTemplatePage(category ? { category } : {}, 0), ["first-page-v3"], ranked);

/** The first, unfiltered page of the home feed or a category, rendered on the server. */
export const getFirstPage = cache((category?: string) => loadFirstPage(category ?? null));

const loadCounts = unstable_cache(async () => {
  const rows = await getCategoryRows();
  return Promise.all(rows.map(async (row) => [row.id, await countPublishedInCategories([row.id, ...rows.filter((child) => child.parentId === row.id).map((child) => child.id)])] as const));
}, ["category-counts-v1"], options);

/** Every visible category with how many published templates it holds (each counted once). */
export const getCategoriesWithCounts = cache(async (): Promise<TemplateCategory[]> => {
  const [rows, counts] = await Promise.all([getCategoryRows(), loadCounts()]);
  const countById = new Map(counts);
  return rows.map((row) => ({ ...row, templateCount: countById.get(row.id) ?? 0 }));
});

type ColorOnlineLists = { everywhere: ColorOnline; /** By category id. */ categories: Record<string, ColorOnline> };
const loadColorOnline = unstable_cache(async (): Promise<ColorOnlineLists> => {
  const everywhere: ColorOnline = { count: 0, covers: [] };
  const categories: ColorOnlineLists["categories"] = {};
  for (const template of await listCardsByIds(Object.keys(await loadColoring()))) {
    const cover = setCover(template);
    // A craft counts for its categories and for the main ones above them.
    const own = [...new Set([...template.categoryIds, ...template.categoryRootIds])].map((id) => (categories[id] ??= { count: 0, covers: [] }));
    for (const list of [everywhere, ...own]) {
      list.count++;
      if (cover && list.covers.length < 3) list.covers.push(cover);
    }
  }
  return { everywhere, categories };
}, ["color-online-v1"], options);

/** The published crafts that can be colored online, on the whole site and in each category. */
export const getColorOnline = cache((): Promise<ColorOnlineLists> => loadColorOnline().catch((error: unknown) => {
  console.error("Failed to count the crafts to color", error);
  return { everywhere: { count: 0, covers: [] }, categories: {} };
}));

const loadCategoryCovers = unstable_cache(async () => {
  const rows = await getCategoryRows();
  const roots = rows.filter((row) => !row.parentId);
  const lists = await Promise.all(roots.map(async (row) => {
    const categoryIds = [row.id, ...rows.filter((child) => child.parentId === row.id).map((child) => child.id)];
    const { templates } = await queryCards({ category: row.slug }, { offset: 0, limit: 12, categoryIds });
    return [row.id, templates.flatMap((template) => template.thumbnailUrl ?? template.galleryImages?.[0]?.url ?? [])] as const;
  }));
  // A craft can sit in several categories. Each card gets pictures the cards before it have not used, as far as
  // its crafts allow, so the page does not show the same craft on every card.
  const used = new Set<string>();
  return lists.map(([id, pictures]) => {
    const fresh = pictures.filter((picture) => !used.has(picture));
    const chosen = [...fresh, ...pictures.filter((picture) => used.has(picture))].slice(0, 3);
    chosen.forEach((picture) => used.add(picture));
    return [id, chosen] as const;
  });
}, ["category-covers-v2"], options);

/** The pictures of the first three crafts of every main category, by category id: what the Categories page shows on each card. */
export async function getCategoryCovers(): Promise<Record<string, string[]>> {
  try {
    return Object.fromEntries(await loadCategoryCovers());
  } catch (error) {
    console.error("Failed to load category covers", error);
    return {};
  }
}

/** Main categories that have templates, followed by their non-empty subcategories. */
export async function getCachedCategories(): Promise<TemplateCategory[]> {
  try {
    const filled = (await getCategoriesWithCounts()).filter((category) => category.templateCount);
    const roots = filled.filter((category) => !category.parentId && category.slug !== "craft-classes" && category.slug !== "stories");
    const rootIds = new Set(roots.map((root) => root.id));
    return [...roots, ...filled.filter((category) => category.parentId && rootIds.has(category.parentId))];
  } catch (error) {
    console.error("Failed to load template categories", error);
    return [];
  }
}

/** A category and its non-empty types. */
export async function getCachedCategoryPage(slug: string) {
  const categories = await getCategoriesWithCounts();
  const category = categories.find((item) => item.slug === slug);
  if (!category) return null;
  return { category, types: categories.filter((item) => item.parentId === category.id) };
}

/** A category plus its main category (if any), for showing where a template lives. */
export async function getCachedCategoryTrail(categoryId: string): Promise<TemplateCategoryTrail | null> {
  const rows = await getCategoryRows();
  const category = rows.find((row) => row.id === categoryId);
  return category ? { category, parent: rows.find((row) => row.id === category.parentId) ?? null } : null;
}

// Thrown rather than returned, so made-up addresses don't each leave an entry in the cache.
const NOT_FOUND = "TEMPLATE_NOT_FOUND";
const loadTemplate = unstable_cache(async (slug: string) => {
  const template = await getPublishedTemplateBySlug(slug);
  if (!template) throw new Error(NOT_FOUND);
  return template;
}, ["template-v3"], options);

/** A template for its own page. Related templates load separately, after the page is showing. */
export const getCachedTemplateContent = cache(async (slug: string) => {
  const [template, badges, rows] = await Promise.all([
    loadTemplate(slug).catch((error: unknown) => {
      if (error instanceof Error && error.message === NOT_FOUND) return null;
      throw error;
    }),
    getBadges(),
    getCategoryRows(),
  ]);
  if (!template) return null;
  const category = rows.find((row) => row.id === template.category.id);
  const categoryTrail: TemplateCategoryTrail | null = category ? { category, parent: rows.find((row) => row.id === category.parentId) ?? null } : null;
  return { template: { ...template, badge: badges.get(template.id) ?? null }, categoryTrail };
});

const RELATED_LIMIT = 24;

/** Author-picked similar templates first (in their order), then the closest matches from the same category, then from the whole site. */
export async function listRelatedTemplates(slug: string): Promise<PublishedTemplate[] | null> {
  const content = await getCachedTemplateContent(slug);
  if (!content) return null;
  const { template } = content;
  const pickedIds = template.similarTemplateIds.filter((id) => id !== template.id);
  const [picked, candidates, badges] = await Promise.all([pickedIds.length ? listCardsByIds(pickedIds) : [], listRelatedCandidates(template.category.id), getBadges()]);
  const pickedById = new Map(picked.map((item) => [item.id, item]));
  const chosen = pickedIds.flatMap((id) => pickedById.get(id) ?? []);
  const addClosest = (items: PublishedTemplate[]) => {
    const taken = new Set([template.id, ...chosen.map((item) => item.id)]);
    chosen.push(...rankSimilarTemplates(template, items.filter((item) => !taken.has(item.id))));
  };
  addClosest(candidates);
  // A small category can hold only this craft, which left the grid empty.
  if (chosen.length < RELATED_LIMIT) addClosest(await listRelatedCandidates(null));
  // Tags and supplies were only needed for ranking.
  const cards = chosen.slice(0, RELATED_LIMIT).map((item) => ({ ...item, tags: [], tagI18n: undefined, supplies: [] }));
  return withBadges(cards, badges);
}

/** Search results, best match first. */
export async function searchTemplates(search: string, limit: number): Promise<PublishedTemplate[]> {
  const [ids, badges] = await Promise.all([searchPublishedTemplateIds(search, limit), getBadges()]);
  if (!ids.length) return [];
  const byId = new Map((await listCardsByIds(ids)).map((template) => [template.id, template]));
  return withBadges(ids.flatMap((id) => byId.get(id) ?? []), badges);
}

/** Cards for saved or liked templates. */
export async function getCardsByIds(ids: string[]) {
  return ids.length ? withBadges(await listCardsByIds(ids), await getBadges()) : [];
}

export const getCachedTag = unstable_cache(async (slug: string) => getTemplateTagBySlug(slug), ["tag-v3"], options);
export const getCachedTagPage = unstable_cache(async (slug: string, offset: number, limit: number) => listPublishedTemplatesByTag(slug, { offset, limit }), ["tag-page-v3"], options);

// Resolves an old id-based link to the template's current slug (null if it is no longer published).
export async function getCachedTemplateSlugById(id: string) {
  return getPublishedSlugById(id);
}
