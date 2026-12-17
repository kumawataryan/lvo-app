import "server-only";

import { isActive, isPaid, listAllPurchases } from "@/lib/admin/metrics";
import { pushToRecipients, renderBroadcast, type BroadcastDraft } from "@/lib/admin/broadcast";
import { listAllAuthUsers } from "@/lib/admin/users";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { isMissingColumn } from "@/lib/supabase/missing-column";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A moment counts for this many days, so a missed daily run still catches it, without emailing people from long ago. */
const CATCH_UP_DAYS = 3;
const BATCH_LIMIT = 500;

export const TRIGGERS = [
  { key: "before_renewal", label: "Before a plan renews", days: "days before it renews", hint: "Once for each renewal. Lifetime plans never renew." },
  { key: "after_signup_no_plan", label: "After signing up, if they haven't bought", days: "days after signing up", hint: "Once. Skipped if they bought a plan or started a trial." },
  { key: "after_purchase", label: "After buying a plan", days: "days after buying", hint: "Once for each plan bought." },
  { key: "trial_day", label: "During a free trial", days: "days into the trial", hint: "Once. Skipped if they bought a plan." },
  { key: "inactive_subscriber", label: "Paying customer gone quiet", days: "days without signing in or downloading", hint: "Again only after they come back and go quiet again." },
  { key: "inactive_free", label: "Free user gone quiet", days: "days without signing in or downloading", hint: "Again only after they come back and go quiet again." },
] as const;

export type TriggerKey = (typeof TRIGGERS)[number]["key"];

export function isTriggerKey(value: unknown): value is TriggerKey {
  return TRIGGERS.some((trigger) => trigger.key === value);
}

export type Automation = {
  id: string;
  name: string;
  trigger: TriggerKey;
  days: number;
  subject: string;
  heading: string;
  message: string;
  cta_label: string;
  cta_href: string;
  push_title: string;
  push_body: string;
  enabled: boolean;
  updated_at: string;
};

export function draftOf(automation: Automation): BroadcastDraft {
  return { subject: automation.subject, heading: automation.heading, message: automation.message, ctaLabel: automation.cta_label, ctaHref: automation.cta_href, pushTitle: automation.push_title ?? "", pushBody: automation.push_body ?? "" };
}

/** null when the tables haven't been created yet. */
export async function listAutomations(): Promise<Automation[] | null> {
  const columns = "id, name, trigger, days, subject, heading, message, cta_label, cta_href, enabled, updated_at";
  const read = (withPush: boolean) => createSupabaseServiceRoleClient()
    .from("email_automations")
    .select(withPush ? `${columns}, push_title, push_body` : columns)
    .order("created_at", { ascending: true });
  let { data, error } = await read(true);
  // Before migration 202612170004 there are no push columns: the emails still work, without a push.
  if (isMissingColumn(error)) ({ data, error } = await read(false));
  if (error) return null;
  return ((data ?? []) as unknown as Partial<Automation>[]).map((row) => ({ push_title: "", push_body: "", ...row }) as Automation);
}

type Match = { userId: string; email: string; name: string | null; date: string | null; period: string };

/** Everything the triggers look at, loaded once per run. */
async function loadPeople(now: number) {
  const supabase = createSupabaseServiceRoleClient();
  const [accounts, purchases, trials, profiles, optedOut, downloads] = await Promise.all([
    listAllAuthUsers(),
    listAllPurchases(supabase),
    supabase.from("free_trials").select("user_id, starts_at, ends_at").limit(10000),
    supabase.from("user_profiles").select("user_id, parent_name").limit(10000),
    supabase.from("email_leads").select("email").not("unsubscribed_at", "is", null).limit(10000),
    // Newest first: the first row seen for a person is their latest download.
    supabase.from("template_downloads").select("user_id, created_at").gte("created_at", new Date(now - 400 * DAY_MS).toISOString()).order("created_at", { ascending: false }).limit(50000),
  ]);
  const lastDownload = new Map<string, string>();
  for (const row of downloads.data ?? []) if (!lastDownload.has(row.user_id)) lastDownload.set(row.user_id, row.created_at);
  return {
    accounts,
    purchases,
    trials: new Map((trials.data ?? []).map((row) => [row.user_id as string, row as { starts_at: string; ends_at: string }])),
    names: new Map((profiles.data ?? []).map((row) => [row.user_id as string, (row.parent_name as string | null) ?? null])),
    unsubscribed: new Set((optedOut.data ?? []).map((row) => (row.email as string).toLowerCase())),
    lastDownload,
  };
}

type People = Awaited<ReturnType<typeof loadPeople>>;

/** Who matches a trigger today. Each match carries the "period" that makes it a separate send. */
function matchesFor(trigger: TriggerKey, days: number, people: People, now: number): Match[] {
  const daysSince = (iso: string) => (now - new Date(iso).getTime()) / DAY_MS;
  const inWindow = (elapsed: number) => elapsed >= days && elapsed < days + CATCH_UP_DAYS;
  const matches: Match[] = [];

  const byUser = new Map<string, typeof people.purchases>();
  for (const row of people.purchases) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

  for (const account of people.accounts) {
    const email = account.email?.toLowerCase();
    if (!email || people.unsubscribed.has(email)) continue;
    const base = { userId: account.id, email, name: people.names.get(account.id) ?? null };
    const rows = byUser.get(account.id) ?? [];
    const active = rows.filter((row) => isActive(row, now));
    const paidEver = rows.some(isPaid);
    const trial = people.trials.get(account.id);
    const lastSeen = [account.last_sign_in_at, people.lastDownload.get(account.id), account.created_at].filter(Boolean).sort().pop()!;

    switch (trigger) {
      case "before_renewal":
        for (const row of active) {
          if (row.cancel_at_period_end || row.plan_id === "lifetime" || !row.current_period_end) continue;
          const daysLeft = (new Date(row.current_period_end).getTime() - now) / DAY_MS;
          if (daysLeft > 0 && daysLeft <= days) matches.push({ ...base, date: row.current_period_end, period: `${row.id}:${row.current_period_end.slice(0, 10)}` });
        }
        break;
      case "after_signup_no_plan":
        if (!paidEver && !trial && inWindow(daysSince(account.created_at))) matches.push({ ...base, date: account.created_at, period: "" });
        break;
      case "after_purchase":
        for (const row of rows) if (isPaid(row) && inWindow(daysSince(row.created_at))) matches.push({ ...base, date: row.current_period_end, period: row.id });
        break;
      case "trial_day":
        if (trial && !paidEver && new Date(trial.ends_at).getTime() > now && inWindow(daysSince(trial.starts_at))) matches.push({ ...base, date: trial.ends_at, period: "" });
        break;
      case "inactive_subscriber":
      case "inactive_free": {
        const paying = active.length > 0;
        if ((trigger === "inactive_subscriber") !== paying) break;
        // Quiet for long enough. The period is the day they were last seen, so coming back starts a new spell.
        if (daysSince(lastSeen) >= days) matches.push({ ...base, date: active[0]?.current_period_end ?? null, period: lastSeen.slice(0, 10) });
        break;
      }
    }
  }
  return matches;
}

async function alreadySent(automationIds: string[]) {
  if (!automationIds.length) return new Set<string>();
  const { data } = await createSupabaseServiceRoleClient().from("email_automation_sends").select("automation_id, user_id, period").in("automation_id", automationIds).limit(100000);
  return new Set((data ?? []).map((row) => `${row.automation_id}:${row.user_id}:${row.period}`));
}

/** For each automation: how many people the next run would email. */
export async function dueCounts(automations: Automation[], now = Date.now()) {
  if (!automations.length) return new Map<string, number>();
  const [people, sent] = await Promise.all([loadPeople(now), alreadySent(automations.map((automation) => automation.id))]);
  return new Map(automations.map((automation) => [
    automation.id,
    matchesFor(automation.trigger, automation.days, people, now).filter((match) => !sent.has(`${automation.id}:${match.userId}:${match.period}`)).length,
  ]));
}

/** Sent counts per automation: last 30 days and ever. */
export async function sentCounts(automationIds: string[], now = Date.now()) {
  const counts = new Map<string, { sent30: number; sentAll: number }>();
  if (!automationIds.length) return counts;
  const { data } = await createSupabaseServiceRoleClient().from("email_automation_sends").select("automation_id, sent_at").in("automation_id", automationIds).limit(100000);
  for (const row of data ?? []) {
    const entry = counts.get(row.automation_id) ?? { sent30: 0, sentAll: 0 };
    entry.sentAll += 1;
    if (now - new Date(row.sent_at).getTime() <= 30 * DAY_MS) entry.sent30 += 1;
    counts.set(row.automation_id, entry);
  }
  return counts;
}

/** The daily run: sends every switched-on automation to the people who newly match it, and records each send. */
export async function runCustomAutomations({ dryRun = false, now = Date.now() } = {}) {
  const automations = (await listAutomations())?.filter((automation) => automation.enabled) ?? [];
  if (!automations.length) return { sent: 0, failed: 0, pushed: 0, due: 0 };

  const supabase = createSupabaseServiceRoleClient();
  const [people, sent] = await Promise.all([loadPeople(now), alreadySent(automations.map((automation) => automation.id))]);
  const work = automations.flatMap((automation) =>
    matchesFor(automation.trigger, automation.days, people, now)
      .filter((match) => !sent.has(`${automation.id}:${match.userId}:${match.period}`))
      .map((match) => ({ automation, match })),
  );
  if (dryRun) return { sent: 0, failed: 0, pushed: 0, due: work.length };

  let sentCount = 0;
  let failed = 0;
  let pushed = 0;
  for (const { automation, match } of work.slice(0, BATCH_LIMIT)) {
    // Record first: if two runs overlap, the second can't claim the same send, so nobody gets it twice.
    const { error: claimError } = await supabase.from("email_automation_sends").insert({ automation_id: automation.id, user_id: match.userId, period: match.period });
    if (claimError) continue;
    const ok = await sendBrevoEmail({ to: match.email, ...renderBroadcast(draftOf(automation), match) });
    // The push goes with the email, at the same moment, to people who turned notifications on.
    if (ok) pushed += await pushToRecipients(draftOf(automation), [match]);
    if (ok) sentCount += 1;
    else {
      failed += 1;
      // Let tomorrow's run try again.
      await supabase.from("email_automation_sends").delete().match({ automation_id: automation.id, user_id: match.userId, period: match.period });
    }
  }
  return { sent: sentCount, failed, pushed, due: work.length };
}
