import "server-only";

import { nextHoliday, type HolidayCountdown } from "@/lib/holidays";
import { devicesFor, sendToDevices, usersWithPush, type PushMessage } from "@/lib/push/send";
import { listPublishedSets } from "@/lib/sets/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { listTemplatePage } from "@/lib/templates/cached";
import { craftMinutes, type CraftPeek } from "@/lib/templates/highlights-shared";
import { getHomeHighlights } from "@/lib/templates/highlights";
import { parseTemplateQuery } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";
import { kidAge, pickForDay, pickQuery } from "./today-pick";

// Notifications that bring families back, sent by a daily cron (app/api/cron/retention-push). Each one names a child
// and a craft, never a bare "come back!":
//  - a week before a holiday that has a set: "7 days to Christmas: 12 crafts for Meera";
//  - otherwise on Fridays: the weekend's pick for each child, the same craft the home page shows on Saturday.
// Nobody gets more than one a day (push_sends), so running the job twice sends nothing new.

type Kid = { id: string; user_id: string; name: string; birth_year: number; gender: string | null };
type Outcome = { kind: "holiday" | "weekend_picks" | null; holiday?: string; candidates: number; sent: number; skipped: number; preview?: Array<{ userId: string } & PushMessage> };

const HOLIDAY_DAYS_BEFORE = 7;
const FRIDAY = 5;
const names = (list: string[]) => (list.length <= 2 ? list.join(" & ") : `${list.slice(0, -1).join(", ")} & ${list.at(-1)}`);
const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** A holiday exactly a week away that is the same for families in India and abroad (the job doesn't know who is where). */
async function holidayInAWeek(today: string): Promise<HolidayCountdown | null> {
  const sets = await listPublishedSets().catch(() => []);
  const india = nextHoliday(sets, today, true);
  const abroad = nextHoliday(sets, today, false);
  return india && abroad && india.name === abroad.name && india.daysLeft === HOLIDAY_DAYS_BEFORE ? india : null;
}

async function kidsOf(userIds: string[]) {
  const supabase = createSupabaseServiceRoleClient();
  const kids = new Map<string, Kid[]>();
  for (let index = 0; index < userIds.length; index += 500) {
    const { data, error } = await supabase.from("kids").select("id, user_id, name, birth_year, gender").in("user_id", userIds.slice(index, index + 500)).order("sort_order");
    if (error) throw new Error(`Unable to load kids: ${error.message}`);
    for (const kid of (data ?? []) as Kid[]) kids.set(kid.user_id, [...(kids.get(kid.user_id) ?? []), kid]);
  }
  return kids;
}

/** Each child's craft for `day`, from the same list the home page picks from. Lists are shared between children of the same age. */
function picker(day: string) {
  const lists = new Map<string, Promise<PublishedTemplate[]>>();
  return async (kid: Kid) => {
    const query = pickQuery({ id: kid.id, birthYear: kid.birth_year, gender: kid.gender });
    if (!lists.has(query)) lists.set(query, listTemplatePage(parseTemplateQuery(new URLSearchParams(query))!.query, 0).then((page) => page.data).catch(() => []));
    return pickForDay(await lists.get(query)!, kid.id, day);
  };
}

function holidayMessage(holiday: HolidayCountdown, kids: Kid[]): PushMessage {
  const who = kids.length ? ` for ${names(kids.slice(0, 3).map((kid) => kid.name))}` : "";
  return { title: `${HOLIDAY_DAYS_BEFORE} days to ${holiday.name} 🎉`, body: `${holiday.set.count} ${holiday.name} crafts${who}, ready to print this weekend.`, url: holiday.set.firstSlug ? `/t/${holiday.set.firstSlug}?set=${holiday.set.slug}` : "/" };
}

async function weekendMessage(kids: Kid[], pick: (kid: Kid) => Promise<PublishedTemplate | null>, fallback: CraftPeek | null): Promise<PushMessage | null> {
  const picks = (await Promise.all(kids.slice(0, 3).map(async (kid) => ({ kid, craft: await pick(kid) })))).filter((item): item is { kid: Kid; craft: PublishedTemplate } => Boolean(item.craft));
  if (picks.length === 1) {
    const [{ kid, craft }] = picks;
    const minutes = craft.durationMinutes || craftMinutes(kidAge(kid.birth_year));
    return { title: `This weekend with ${kid.name} 🎨`, body: `${craft.title}, about ${minutes} minutes. Tap to print it.`, url: `/t/${craft.slug}` };
  }
  if (picks.length > 1) {
    return { title: `Weekend crafts for ${names(picks.map((item) => item.kid.name))} 🎨`, body: picks.map((item) => `${item.kid.name}: ${item.craft.title}`).join(" · "), url: "/" };
  }
  // No children added (or no crafts for their age): this week's favourite, if there is one.
  if (!fallback) return null;
  return { title: "A craft for the weekend 🎨", body: `${fallback.name}: this week’s favourite.`, url: `/t/${fallback.slug}` };
}

export async function sendRetentionPushes({ dryRun = false, now = new Date() }: { dryRun?: boolean; now?: Date } = {}): Promise<Outcome> {
  const today = now.toISOString().slice(0, 10);
  const holiday = await holidayInAWeek(today);
  const kind = holiday ? "holiday" : now.getUTCDay() === FRIDAY ? "weekend_picks" : null;
  if (!kind) return { kind: null, candidates: 0, sent: 0, skipped: 0 };

  const userIds = [...(await usersWithPush())];
  if (!userIds.length) return { kind, holiday: holiday?.name, candidates: 0, sent: 0, skipped: 0 };
  const supabase = createSupabaseServiceRoleClient();
  const [devices, kids, already, highlights] = await Promise.all([
    devicesFor(userIds),
    kidsOf(userIds),
    supabase.from("push_sends").select("user_id").eq("sent_on", today).limit(100000).then(({ data }) => new Set((data ?? []).map((row) => row.user_id as string))),
    getHomeHighlights().catch(() => null),
  ]);
  // The weekend's pick is Saturday's, so the craft named here is the one on the home page tomorrow.
  const pick = picker(addDays(today, 1));
  const fallback = highlights?.favourites[0] ?? null;

  let sent = 0, skipped = 0;
  const preview: Outcome["preview"] = [];
  for (const userId of userIds) {
    const userDevices = devices.get(userId);
    if (!userDevices?.length || already.has(userId)) { skipped += 1; continue; }
    const family = kids.get(userId) ?? [];
    const message = holiday ? holidayMessage(holiday, family) : await weekendMessage(family, pick, fallback);
    if (!message) { skipped += 1; continue; }
    if (dryRun) { preview.push({ userId, ...message }); continue; }
    // Claimed before sending: a second run of the job (or a parallel one) finds the row and leaves this person alone.
    const { error } = await supabase.from("push_sends").insert({ user_id: userId, kind, sent_on: today });
    if (error) { skipped += 1; continue; }
    if (await sendToDevices(userDevices, message)) sent += 1;
  }
  return { kind, holiday: holiday?.name, candidates: userIds.length, sent, skipped, ...(dryRun ? { preview } : {}) };
}
