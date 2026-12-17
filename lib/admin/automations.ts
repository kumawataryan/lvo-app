import { planCheckoutNudges } from "@/lib/email/checkout-nudge";
import "server-only";

import { planSubscriptionEmails } from "@/lib/email/subscription-emails";
import { sendInstagramExpiryEmails } from "@/lib/instagram/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;

type Flow = { key: string; title: string; when: string };
type FlowGroup = { title: string; flows: Flow[] };

/** Every email the app sends by itself, in the words the team uses. Keys match the email logs. */
export const FLOW_GROUPS: FlowGroup[] = [
  {
    title: "Paid plans",
    flows: [
      { key: "checkout_nudge", title: "Finish signing up", when: "6 hours or more after someone starts paying for a plan but doesn't finish. Once per person, ever" },
      { key: "invoice", title: "Invoice", when: "Right after each payment, the first one and every renewal" },
      { key: "ending_7d", title: "Plan ends in 7 days", when: "A week before a cancelled plan's access ends" },
      { key: "ending_1d", title: "Plan ends tomorrow", when: "The day before a cancelled plan's access ends" },
      { key: "payment_failed", title: "Payment failed", when: "When a renewal payment is refused" },
      { key: "winback_30d", title: "Come back, 30 days", when: "30 days after a plan ends" },
      { key: "winback_60d", title: "Come back, 60 days", when: "60 days after a plan ends" },
    ],
  },
  {
    title: "Free trial",
    flows: [
      { key: "trial_started", title: "Trial started", when: "Right after the free month starts" },
      { key: "trial_ending_7d", title: "Trial ends in 7 days", when: "A week before the free month ends" },
      { key: "trial_ending_1d", title: "Trial ends tomorrow", when: "The day before the free month ends" },
      { key: "trial_ended", title: "Trial ended", when: "When the free month ends without a plan" },
    ],
  },
  {
    title: "Instagram and account",
    flows: [
      { key: "instagram_ending", title: "Instagram access ending", when: "A few days before Instagram access ends" },
      { key: "welcome", title: "Welcome", when: "Right after someone signs up" },
    ],
  },
];

export type FlowStats = { sent30: number; sentAll: number; due: number | null };

/** How many of each automatic email went out (last 30 days and ever) and how many the next run will send. */
export async function getAutomationStats(now = new Date()) {
  const supabase = createSupabaseServiceRoleClient();
  const monthAgo = now.getTime() - 30 * DAY_MS;

  const [subLog, trialLog, welcomeLog, instagramSent, subDue, trialDue, instagramDue, invoicesSent, nudgeDue] = await Promise.all([
    supabase.from("subscription_email_log").select("email_key, sent_at").limit(50000),
    supabase.from("trial_email_log").select("email_key, sent_at").limit(50000),
    supabase.from("user_email_log").select("email_key, sent_at").limit(50000),
    supabase.from("instagram_subscriptions").select("user_id", { count: "exact", head: true }).not("expiry_reminder_for", "is", null),
    planSubscriptionEmails(now).catch(() => null),
    dueTrialEmails(now).catch(() => null),
    sendInstagramExpiryEmails({ dryRun: true, now }).then((result) => ("due" in result ? result.due ?? 0 : 0)).catch(() => null),
    supabase.from("invoices").select("sent_at").not("sent_at", "is", null).limit(50000),
    planCheckoutNudges(now).then((due) => due.length).catch(() => null),
  ]);

  const stats = new Map<string, FlowStats>();
  const bump = (key: string, sentAt: string) => {
    const entry = stats.get(key) ?? { sent30: 0, sentAll: 0, due: 0 };
    entry.sentAll += 1;
    if (new Date(sentAt).getTime() >= monthAgo) entry.sent30 += 1;
    stats.set(key, entry);
  };
  for (const row of [...(subLog.data ?? []), ...(trialLog.data ?? []), ...(welcomeLog.data ?? [])]) bump(row.email_key, row.sent_at);
  for (const row of (invoicesSent.data ?? []) as { sent_at: string }[]) bump("invoice", row.sent_at);

  const get = (key: string) => stats.get(key) ?? { sent30: 0, sentAll: 0, due: 0 };
  for (const flow of FLOW_GROUPS.flatMap((group) => group.flows)) stats.set(flow.key, get(flow.key));

  // Due counts come from the same rules the daily job uses; null where they can't be worked out.
  for (const key of ["ending_7d", "ending_1d", "payment_failed", "winback_30d", "winback_60d"]) get(key).due = subDue ? subDue.filter((item) => item.key === key).length : null;
  for (const key of ["trial_ending_7d", "trial_ending_1d", "trial_ended"]) get(key).due = trialDue ? trialDue.filter((item) => item === key).length : null;
  // These two are sent the moment something happens, so nothing waits for the daily run.
  get("trial_started").due = 0;
  get("welcome").due = 0;
  get("invoice").due = 0;
  get("checkout_nudge").due = nudgeDue;
  // Instagram reminders are marked on the subscription instead of a log, so only the total is known.
  const instagram = get("instagram_ending");
  instagram.sentAll = instagramSent.count ?? 0;
  instagram.sent30 = -1;
  instagram.due = instagramDue;

  return stats;
}

/** The trial emails the next daily run would send (same rules as sendDueTrialEmails). */
async function dueTrialEmails(now: Date) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: trials, error } = await supabase
    .from("free_trials")
    .select("user_id, ends_at")
    .gte("ends_at", new Date(now.getTime() - 7 * DAY_MS).toISOString())
    .limit(5000);
  if (error) throw error;
  if (!trials?.length) return [];

  const userIds = trials.map((trial) => trial.user_id);
  const [{ data: purchases }, { data: instagram }, { data: sent }] = await Promise.all([
    supabase.from("purchases").select("user_id").in("user_id", userIds).neq("gateway", "etsy").in("status", ["active", "completed"]),
    supabase.from("instagram_subscriptions").select("user_id").in("user_id", userIds).gt("access_until", now.toISOString()),
    supabase.from("trial_email_log").select("user_id, email_key").in("user_id", userIds),
  ]);
  const subscribed = new Set([...(purchases ?? []), ...(instagram ?? [])].map((row) => row.user_id));
  const already = new Set((sent ?? []).map((row) => `${row.user_id}:${row.email_key}`));

  return trials.flatMap((trial) => {
    if (subscribed.has(trial.user_id)) return [];
    const daysLeft = (new Date(trial.ends_at).getTime() - now.getTime()) / DAY_MS;
    const key = daysLeft > 1 && daysLeft <= 7 ? "trial_ending_7d" : daysLeft > 0 && daysLeft <= 1 ? "trial_ending_1d" : daysLeft <= 0 ? "trial_ended" : null;
    return key && !already.has(`${trial.user_id}:${key}`) ? [key] : [];
  });
}
