import type { MetadataRoute } from "next";

import { defaultLocale, localizeHref, locales } from "@/i18n/config";
import { SITE_URL } from "@/lib/seo";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { categoryPath } from "@/lib/templates/category-path";

// Rebuilt at most once an hour.
export const revalidate = 3600;

const STATIC_PAGES: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" | "yearly" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/browse", priority: 0.9, changeFrequency: "daily" },
  { path: "/sets", priority: 0.8, changeFrequency: "weekly" },
  { path: "/color-online", priority: 0.8, changeFrequency: "weekly" },
  { path: "/games", priority: 0.6, changeFrequency: "weekly" },
  { path: "/stories", priority: 0.6, changeFrequency: "weekly" },
  { path: "/craft-classes", priority: 0.6, changeFrequency: "weekly" },
  { path: "/subscription", priority: 0.7, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy-policy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms-and-conditions", priority: 0.2, changeFrequency: "yearly" },
];

type Row = Record<string, unknown>;

/** Every row a query returns, 1000 at a time. An error (e.g. a missing table) gives what was read so far. */
async function readAll(page: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: unknown }>) {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) return rows;
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < 1000) return rows;
  }
}

/** /sitemap.xml: every published craft, set, category and tag, plus the main pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date().toISOString();
  const supabase = createSupabaseServiceRoleClient();
  const [templates, sets, categories, tags] = await Promise.all([
    readAll((from, to) => supabase.from("templates").select("slug, updated_at, published_at").eq("status", "published").lte("published_at", now).order("published_at", { ascending: false }).range(from, to)),
    readAll((from, to) => supabase.from("template_sets").select("slug, updated_at").eq("status", "published").range(from, to)),
    readAll((from, to) => supabase.from("template_categories").select("id, slug, parent_id").eq("is_active", true).range(from, to)),
    readAll((from, to) => supabase.from("template_tags").select("slug").range(from, to)),
  ]);

  const address = (path: string, locale: (typeof locales)[number]) => { const local = localizeHref(path, locale); return `${SITE_URL}${local === "/" ? "" : local}`; };
  // Every page is listed once per language, each pointing at the others, so search engines show the right one.
  const inEachLanguage = <Entry extends { path: string }>({ path, ...rest }: Entry) => {
    const languages = { ...Object.fromEntries(locales.map((locale) => [locale, address(path, locale)])), "x-default": address(path, defaultLocale) };
    return locales.map((locale) => ({ ...rest, url: address(path, locale), alternates: { languages } }));
  };
  const date = (row: Row) => (typeof row.updated_at === "string" ? row.updated_at : typeof row.published_at === "string" ? row.published_at : undefined);
  const slugById = new Map(categories.map((row) => [row.id as string, row.slug as string]));

  return [
    ...STATIC_PAGES.flatMap((page) => inEachLanguage({ path: page.path, changeFrequency: page.changeFrequency, priority: page.priority })),
    ...templates.flatMap((row) => inEachLanguage({ path: `/t/${row.slug}`, lastModified: date(row), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...sets.flatMap((row) => inEachLanguage({ path: `/sets/${row.slug}`, lastModified: date(row), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...categories.flatMap((row) => {
      const parent = row.parent_id ? slugById.get(row.parent_id as string) : null;
      if (row.parent_id && !parent) return [];
      return inEachLanguage({ path: parent ? categoryPath(parent, row.slug as string) : categoryPath(row.slug as string), changeFrequency: "weekly" as const, priority: parent ? 0.6 : 0.7 });
    }),
    ...tags.flatMap((row) => inEachLanguage({ path: `/tags/${row.slug}`, changeFrequency: "weekly" as const, priority: 0.4 })),
  ];
}
