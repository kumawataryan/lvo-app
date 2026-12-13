import "server-only";

import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";

import { setCover } from "@/lib/sets/types";
import { createSupabaseServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { getCachedTemplateContent } from "@/lib/templates/cached";
import type { CraftMonth, CraftPeek, HomeHighlights, SavedPeek } from "@/lib/templates/highlights-shared";
import { listCardsByIds, publicMediaUrl } from "@/lib/templates/repository";
import type { PublishedTemplate } from "@/lib/templates/types";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Fewer new crafts than this in a week, and the "new this week" tile stays away. */
const MIN_NEW = 3;
/** How many people must have downloaded a craft this week before it is called a favourite. */
const MIN_PEOPLE = 5;
const SHOWN = 3;

const peek = (template: PublishedTemplate): CraftPeek => ({ slug: template.slug, name: template.title, image: setCover(template) ?? null });

async function newThisWeek(): Promise<HomeHighlights["fresh"]> {
  const now = Date.now();
  const { data, count, error } = await createSupabaseServerClient()
    .from("templates").select("id", { count: "exact" }).eq("status", "published")
    .gte("published_at", new Date(now - WEEK_MS).toISOString()).lte("published_at", new Date(now).toISOString())
    .order("published_at", { ascending: false }).limit(SHOWN);
  if (error) throw new Error(`Unable to load the new crafts: ${error.message}`);
  if ((count ?? 0) < MIN_NEW) return null;
  const order = data.map((row: { id: string }) => row.id);
  const cards = (await listCardsByIds(order)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return { count: count ?? 0, crafts: cards.map(peek) };
}

/** The crafts most people downloaded for the first time this week. Empty until there are three real favourites. */
async function weekFavourites(): Promise<CraftPeek[]> {
  // One row per person and craft, so nobody counts twice. The latest 1000 are plenty to rank three crafts by.
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("template_downloads").select("template_id").gte("created_at", new Date(Date.now() - WEEK_MS).toISOString())
    .order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`Unable to load this week's downloads: ${error.message}`);
  const people = new Map<string, number>();
  for (const { template_id: id } of data as Array<{ template_id: string }>) people.set(id, (people.get(id) ?? 0) + 1);
  const order = [...people].filter(([, count]) => count >= MIN_PEOPLE).sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, SHOWN + 5);
  if (order.length < SHOWN) return [];
  // A few more than needed were asked for, in case one was taken down since.
  const cards = (await listCardsByIds(order)).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)).slice(0, SHOWN);
  return cards.length === SHOWN ? cards.map(peek) : [];
}

/** What is new and popular this week, the same for every visitor. Worked out again every six hours, and whenever a craft is saved. */
export const getHomeHighlights = unstable_cache(async (): Promise<HomeHighlights> => {
  const [fresh, favourites] = await Promise.all([newThisWeek(), weekFavourites()]);
  return { fresh, favourites };
}, ["home-highlights-v1"], { revalidate: 21600, tags: ["templates"] });

/** The crafts this person downloaded last, newest first, for printing them again. */
export async function getRecentDownloads(supabase: SupabaseClient, userId: string): Promise<PublishedTemplate[]> {
  // A few more than are shown, because some may need a plan they no longer have, or have no file to print.
  const { data, error } = await supabase.from("template_downloads").select("template:templates!inner(slug, status)").eq("user_id", userId).eq("template.status", "published").order("created_at", { ascending: false }).limit(6);
  if (error) throw new Error(`Unable to load the last downloads: ${error.message}`);
  const slugs = (data as unknown as Array<{ template: { slug: string } }>).map((row) => row.template.slug);
  const found = await Promise.all(slugs.map((slug) => getCachedTemplateContent(slug).catch(() => null)));
  // Tags and supplies are for the craft's own page.
  return found.flatMap((content) => (content ? [{ ...content.template, tags: [], supplies: [] }] : []));
}

/** Crafts this person saved and never downloaded (printing counts as downloading), the latest saved first. */
export async function getSavedNotPrinted(supabase: SupabaseClient, userId: string): Promise<SavedPeek[]> {
  const [saved, downloads] = await Promise.all([
    supabase.from("template_collection_items")
      .select("template:templates!inner(id, slug, title, thumbnail_path), collection:template_collections!inner(user_id)")
      .eq("collection.user_id", userId).eq("template.status", "published").not("template.printable_path", "is", null)
      .order("created_at", { ascending: false }).limit(60),
    supabase.from("template_downloads").select("template_id").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000),
  ]);
  if (saved.error || downloads.error) throw new Error(`Unable to load the saved crafts: ${(saved.error ?? downloads.error)!.message}`);
  const have = new Set((downloads.data as Array<{ template_id: string }>).map((row) => row.template_id));
  const rows = (saved.data as unknown as Array<{ template: { id: string; slug: string; title: string; thumbnail_path: string | null } }>).map((row) => row.template);
  // A craft can be saved in several collections. A few more than are shown, to fill the gap when one is downloaded.
  return [...new Map(rows.map((row) => [row.id, row])).values()].filter((row) => !have.has(row.id)).slice(0, 6)
    .map((row) => ({ id: row.id, slug: row.slug, name: row.title, image: publicMediaUrl(row.thumbnail_path) }));
}

/** Below this, a month is not much to look back on. */
const MIN_MONTH = 2;
/** For this many days into a new month, the one before may be shown. */
const LOOK_BACK_DAYS = 7;

/** The month "2026-12" (or the one `back` months before it). */
function monthKey(month: string, back = 0) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 - back, 1)).toISOString().slice(0, 7);
}
const indiaDay = (time: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(time);

/** The crafts this person got this month, by the day in India. Each craft counts once, however often it was printed. */
export async function getCraftMonth(supabase: SupabaseClient, userId: string, now = Date.now()): Promise<CraftMonth | null> {
  const today = indiaDay(now);
  const current = today.slice(0, 7);
  const previous = monthKey(current, 1);
  const { data, error } = await supabase.from("template_downloads").select("created_at").eq("user_id", userId).gte("created_at", `${previous}-01T00:00:00+05:30`).order("created_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`Unable to load the month: ${error.message}`);
  const count = (month: string) => (data as Array<{ created_at: string }>).filter((row) => indiaDay(Date.parse(row.created_at)).startsWith(month)).length;
  const month = count(current) >= MIN_MONTH ? current : Number(today.slice(8)) <= LOOK_BACK_DAYS && count(previous) >= MIN_MONTH ? previous : null;
  return month ? { name: new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(Date.parse(`${month}-01`)), crafts: count(month) } : null;
}
