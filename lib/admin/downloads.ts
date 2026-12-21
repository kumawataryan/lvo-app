import "server-only";

import { emailsFor, isActive, listAllPurchases } from "@/lib/admin/metrics";
import type { PlanId } from "@/lib/payments/plans";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { publicMediaUrl } from "@/lib/templates/repository";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Download events read for one period, at most. Far above today's volume; past it the page says the split is partial. */
const EVENT_CAP = 50_000;
const FEED_SIZE = 25;

type EventRow = { template_id: string; kind: "download" | "print"; paper_size: "a4" | "letter"; created_at: string };
type PersonRow = { user_id: string; template_id: string; created_at: string };
type TemplateRow = { id: string; title: string; slug: string | null; thumbnail_path: string | null };

export type Craft = { id: string; title: string; slug: string | null; thumbnailUrl: string | null };
export type Standing = { kind: "plan"; plan: PlanId } | { kind: "trial" } | { kind: "free" };

async function pageAll<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, cap: number) {
  const rows: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await read(from, from + 999);
    if (error) throw new Error(`Unable to load downloads: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return { rows, capped: false };
  }
  return { rows, capped: true };
}

/**
 * Download activity for the last `days` days. Totals, the daily chart and the craft ranking come from every download
 * and print (which aren't tied to a person). Who downloaded what comes from the first time each person got each craft:
 * repeat downloads of the same craft count in the totals but not again under the person. Test accounts
 * (scripts/seed-test-users.mjs) and what they downloaded are left out of all of it.
 */
export async function loadDownloadActivity(days: number, page: number) {
  const supabase = createSupabaseServiceRoleClient();
  const now = Date.now();
  const since = new Date(now - days * DAY_MS).toISOString();
  const previousSince = new Date(now - 2 * days * DAY_MS).toISOString();

  const [events, previous, people, feed, purchases, trials] = await Promise.all([
    pageAll<EventRow>((from, to) => supabase.from("template_download_events").select("template_id, kind, paper_size, created_at").eq("is_test", false).gte("created_at", since).order("created_at", { ascending: false }).range(from, to), EVENT_CAP),
    supabase.from("template_download_events").select("kind").eq("is_test", false).gte("created_at", previousSince).lt("created_at", since).limit(EVENT_CAP),
    pageAll<PersonRow>((from, to) => supabase.from("template_downloads").select("user_id, template_id, created_at").eq("is_test", false).gte("created_at", since).order("created_at", { ascending: false }).range(from, to), EVENT_CAP),
    supabase.from("template_downloads").select("user_id, template_id, created_at", { count: "exact" }).eq("is_test", false).gte("created_at", since).order("created_at", { ascending: false }).range((page - 1) * FEED_SIZE, page * FEED_SIZE - 1),
    listAllPurchases(supabase),
    supabase.from("free_trials").select("user_id, ends_at").gt("ends_at", new Date(now).toISOString()),
  ]);
  if (feed.error) throw new Error(`Unable to load downloads: ${feed.error.message}`);

  // Day by day, oldest first, with empty days as zeros so the chart has no gaps.
  const byDay = new Map<string, { day: string; downloads: number; prints: number }>();
  for (let time = now - (days - 1) * DAY_MS; time <= now; time += DAY_MS) {
    const day = new Date(time).toISOString().slice(0, 10);
    byDay.set(day, { day, downloads: 0, prints: 0 });
  }
  const crafts = new Map<string, { downloads: number; prints: number }>();
  let letter = 0;
  for (const row of events.rows) {
    const point = byDay.get(row.created_at.slice(0, 10));
    const craft = crafts.get(row.template_id) ?? { downloads: 0, prints: 0 };
    if (row.kind === "print") {
      craft.prints += 1;
      if (point) point.prints += 1;
    } else {
      craft.downloads += 1;
      if (point) point.downloads += 1;
    }
    crafts.set(row.template_id, craft);
    if (row.paper_size === "letter") letter += 1;
  }
  const prints = events.rows.filter((row) => row.kind === "print").length;
  const previousRows = (previous.data ?? []) as { kind: string }[];

  // Who got the most crafts in the period.
  const perPerson = new Map<string, number>();
  for (const row of people.rows) perPerson.set(row.user_id, (perPerson.get(row.user_id) ?? 0) + 1);
  const topPeople = [...perPerson.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  const topCrafts = [...crafts.entries()].sort((a, b) => b[1].downloads + b[1].prints - (a[1].downloads + a[1].prints)).slice(0, 8);
  const feedRows = (feed.data ?? []) as PersonRow[];

  const templateIds = [...new Set([...topCrafts.map(([id]) => id), ...feedRows.map((row) => row.template_id)])];
  const [templates, emails] = await Promise.all([
    templateIds.length ? supabase.from("templates").select("id, title, slug, thumbnail_path").in("id", templateIds) : Promise.resolve({ data: [] as TemplateRow[] }),
    emailsFor([...feedRows.map((row) => row.user_id), ...topPeople.map(([id]) => id)]),
  ]);
  const craftById = new Map(((templates.data ?? []) as TemplateRow[]).map((row) => [row.id, { id: row.id, title: row.title, slug: row.slug, thumbnailUrl: publicMediaUrl(row.thumbnail_path) }]));
  const craftFor = (id: string): Craft => craftById.get(id) ?? { id, title: "Deleted craft", slug: null, thumbnailUrl: null };

  // Paying (their current plan), on a free trial, or free.
  const planByUser = new Map<string, PlanId>();
  for (const row of [...purchases].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (isActive(row, now)) planByUser.set(row.user_id, row.plan_id);
  const onTrial = new Set(((trials.data ?? []) as { user_id: string }[]).map((row) => row.user_id));
  const standing = (userId: string): Standing => {
    const plan = planByUser.get(userId);
    return plan ? { kind: "plan", plan } : onTrial.has(userId) ? { kind: "trial" } : { kind: "free" };
  };
  const payingPeople = [...perPerson.keys()].filter((id) => planByUser.has(id)).length;

  return {
    totals: {
      downloads: events.rows.length - prints,
      prints,
      previousDownloads: previousRows.filter((row) => row.kind !== "print").length,
      previousPrints: previousRows.filter((row) => row.kind === "print").length,
      people: perPerson.size,
      payingPeople,
      letter,
      events: events.rows.length,
    },
    capped: events.capped,
    series: [...byDay.values()],
    topCrafts: topCrafts.map(([id, counts]) => ({ ...craftFor(id), ...counts })),
    topPeople: topPeople.map(([userId, crafts]) => ({ userId, email: emails.get(userId) ?? null, crafts, standing: standing(userId) })),
    feed: feedRows.map((row) => ({ ...row, email: emails.get(row.user_id) ?? null, craft: craftFor(row.template_id), standing: standing(row.user_id) })),
    feedTotal: feed.count ?? feedRows.length,
    feedPageSize: FEED_SIZE,
  };
}
