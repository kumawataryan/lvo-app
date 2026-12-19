import "server-only";

import { unstable_cache } from "next/cache";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { readTranslations } from "@/lib/content/localize";
import { getCardsByIds } from "@/lib/templates/cached";
import { publicMediaUrl } from "@/lib/templates/repository";
import type { PublishedTemplate } from "@/lib/templates/types";
import { setCover, type AdminSet, type TemplateSetDetail, type TemplateSetSummary } from "@/lib/sets/types";

type SetRow = { id: string; slug: string; name: string; description: string; printable_path: string | null; status: "draft" | "published"; translations?: unknown; items: Array<{ template_id: string; position: number }> | null };
const SET_COLUMNS = "id, slug, name, description, printable_path, status, translations, items:template_set_items(template_id, position)";

/** True when the sets tables were not created yet, so pages can simply show no sets. */
const notSetUp = (error: { code?: string } | null) => error?.code === "PGRST205" || error?.code === "42P01";
const orderedIds = (row: SetRow) => [...(row.items ?? [])].sort((a, b) => a.position - b.position).map((item) => item.template_id);

/** The set's published crafts, in the set's own order. */
function inOrder(ids: string[], cards: PublishedTemplate[]) {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

function summary(row: SetRow, items: PublishedTemplate[]): TemplateSetSummary {
  return { id: row.id, slug: row.slug, name: row.name, description: row.description, count: items.length, covers: items.flatMap((item) => setCover(item) ?? []), firstSlug: items[0]?.slug ?? null, i18n: readTranslations(row.translations) };
}

/** A published set with its crafts. Null when there is no such set (or it has no published crafts). */
export async function getPublishedSet(slug: string): Promise<TemplateSetDetail | null> {
  const { data, error } = await createSupabaseServiceRoleClient().from("template_sets").select(SET_COLUMNS).eq("slug", slug).eq("status", "published").maybeSingle();
  if (error && !notSetUp(error)) throw new Error(`Unable to load the set: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as SetRow;
  const ids = orderedIds(row);
  const items = inOrder(ids, await getCardsByIds(ids));
  if (!items.length) return null;
  return { ...summary(row, items), hasPrintable: Boolean(row.printable_path), items };
}

/** Every published set that has crafts, newest first, as cards. */
export async function listPublishedSets(): Promise<TemplateSetSummary[]> {
  const { data, error } = await createSupabaseServiceRoleClient().from("template_sets").select(SET_COLUMNS).eq("status", "published").order("created_at", { ascending: false }).limit(60);
  if (notSetUp(error)) return [];
  if (error) throw new Error(`Unable to load sets: ${error.message}`);
  const rows = (data ?? []) as unknown as SetRow[];
  const cards = await getCardsByIds([...new Set(rows.flatMap(orderedIds))]);
  return rows.map((row) => summary(row, inOrder(orderedIds(row), cards))).filter((set) => set.count > 0);
}

/**
 * The same list, kept on the server so pages and the API don't ask the database each time. Saving a set or a
 * template refreshes it (revalidateTag("templates")). A failed load throws, so it is never kept as "no sets".
 */
export const getCachedSets = unstable_cache(listPublishedSets, ["published-sets-v3"], { revalidate: 86400, tags: ["templates"] });

/** One set with its crafts, cached the same way: the set page then needs no database round trip for it. */
export const getCachedSet = unstable_cache(getPublishedSet, ["published-set-v3"], { revalidate: 86400, tags: ["templates"] });

/**
 * The set to show beside a craft: the one asked for (when the craft is really in it), otherwise the first
 * published set the craft belongs to. Null when it is in none.
 */
export async function getSetForTemplate(templateSlug: string, preferredSetSlug?: string | null): Promise<TemplateSetDetail | null> {
  const supabase = createSupabaseServiceRoleClient();
  const { data: template } = await supabase.from("templates").select("id").eq("slug", templateSlug).eq("status", "published").maybeSingle();
  if (!template) return null;
  const { data, error } = await supabase.from("template_set_items").select("set:template_sets!inner(slug, status, created_at)").eq("template_id", template.id).eq("set.status", "published");
  if (error || !data?.length) return null;
  const sets = (data as unknown as Array<{ set: { slug: string; created_at: string } }>).map((row) => row.set).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const chosen = sets.find((set) => set.slug === preferredSetSlug) ?? sets[0];
  return getPublishedSet(chosen.slug);
}

/** The combined file of a published set, for the download. */
export async function getSetPrintable(slug: string) {
  const { data } = await createSupabaseServiceRoleClient().from("template_sets").select("slug, printable_path").eq("slug", slug).eq("status", "published").maybeSingle();
  return data as { slug: string; printable_path: string | null } | null;
}

/** Every set, drafts included, for the admin screen. `ready` is false while the tables are missing. */
export async function listAdminSets(): Promise<{ ready: boolean; sets: AdminSet[] }> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("template_sets").select(SET_COLUMNS).order("created_at", { ascending: false }).limit(200);
  if (notSetUp(error)) return { ready: false, sets: [] };
  if (error) throw new Error(`Unable to load sets: ${error.message}`);
  const rows = (data ?? []) as unknown as SetRow[];
  const ids = [...new Set(rows.flatMap(orderedIds))];
  const templates = new Map<string, { id: string; title: string; image: string | null; published: boolean }>();
  for (let index = 0; index < ids.length; index += 100) {
    const { data: chunk } = await supabase.from("templates").select("id, title, thumbnail_path, status").in("id", ids.slice(index, index + 100));
    for (const row of chunk ?? []) templates.set(row.id, { id: row.id, title: row.title, image: publicMediaUrl(row.thumbnail_path), published: row.status === "published" });
  }
  return { ready: true, sets: rows.map((row) => ({ id: row.id, slug: row.slug, name: row.name, description: row.description, status: row.status, printablePath: row.printable_path, items: orderedIds(row).flatMap((id) => templates.get(id) ?? []) })) };
}
