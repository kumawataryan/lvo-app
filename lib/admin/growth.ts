import "server-only";

import { channelFor, type SourceRow } from "@/lib/analytics/channels";
import { downloadsByUser, isPaid, listAllPurchases, type MoneyByCurrency } from "@/lib/admin/metrics";
import { loadPayments } from "@/lib/admin/payments";
import { listAllAuthUsers, teamRoleOf } from "@/lib/admin/users";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;
export const GROWTH_RANGES = [30, 90, 365] as const;

export function parseGrowthRange(value: string | string[] | undefined) {
  const number = Number(Array.isArray(value) ? value[0] : value);
  return (GROWTH_RANGES as readonly number[]).includes(number) ? number : 90;
}

type AcquisitionRow = NonNullable<SourceRow> & { user_id: string; landing_path: string | null };

async function readAll<T>(table: string, columns: string) {
  const supabase = createSupabaseServiceRoleClient();
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).range(from, from + 999);
    if (error) return { rows, ready: false };
    rows.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < 1000) return { rows, ready: true };
  }
}

export type FunnelStep = { key: string; label: string; detail: string; count: number; trackedSince?: string | null };
export type ChannelRow = { channel: string; signups: number; downloaded: number; paid: number; revenue: MoneyByCurrency };

/**
 * Everyone who signed up in the last `days` days (the team left out), followed to where they got: a download, the
 * free limit, the plans, a checkout, a payment. Each step counts people who reached it at any time since signing up.
 * The same people are split by where they came from.
 */
export async function loadGrowth(days: number) {
  const since = Date.now() - days * DAY_MS;
  const [accounts, purchases, downloads, milestones, acquisition, { payments }] = await Promise.all([
    listAllAuthUsers(),
    listAllPurchases(),
    downloadsByUser(),
    readAll<{ user_id: string; milestone: string; first_at: string }>("user_milestones", "user_id, milestone, first_at"),
    readAll<AcquisitionRow>("user_acquisition", "user_id, utm_source, utm_medium, utm_campaign, referrer_host, landing_path"),
    loadPayments(),
  ]);

  const cohort = accounts.filter((account) => !teamRoleOf(account) && new Date(account.created_at).getTime() >= since);
  const reached = (milestone: string) => new Set(milestones.rows.filter((row) => row.milestone === milestone).map((row) => row.user_id));
  const sawPaywall = reached("paywall_seen");
  const sawPlans = reached("plans_viewed");
  const firstMilestone = milestones.rows.map((row) => row.first_at).sort()[0] ?? null;
  const checkout = new Set(purchases.map((row) => row.user_id));
  const paid = new Set(purchases.filter(isPaid).map((row) => row.user_id));

  const count = (test: (id: string) => boolean) => cohort.filter((account) => test(account.id)).length;
  const steps: FunnelStep[] = [
    { key: "signup", label: "Signed up", detail: "New accounts", count: cohort.length },
    { key: "download", label: "Downloaded a craft", detail: "Got at least one craft", count: count((id) => downloads.has(id)) },
    { key: "limit", label: "Hit the free limit", detail: "Ran out of free downloads for a day", count: count((id) => sawPaywall.has(id)), trackedSince: firstMilestone },
    { key: "plans", label: "Looked at the plans", detail: "Opened the plans page", count: count((id) => sawPlans.has(id) || checkout.has(id)), trackedSince: firstMilestone },
    { key: "checkout", label: "Started checkout", detail: "Opened Razorpay or PayPal", count: count((id) => checkout.has(id)) },
    { key: "paid", label: "Paid", detail: "Bought a plan", count: count((id) => paid.has(id)) },
  ];

  const sourceByUser = new Map(acquisition.rows.map((row) => [row.user_id, row]));
  const revenueByUser = new Map<string, MoneyByCurrency>();
  for (const row of payments) {
    const money = revenueByUser.get(row.userId) ?? {};
    money[row.currency] = (money[row.currency] ?? 0) + row.amount;
    revenueByUser.set(row.userId, money);
  }
  const channels = new Map<string, ChannelRow>();
  for (const account of cohort) {
    // Accounts from before tracking began have no row at all; those made since, without cookie consent, have an empty one.
    const channel = sourceByUser.has(account.id) ? channelFor(sourceByUser.get(account.id)) : "Not tracked";
    const entry = channels.get(channel) ?? { channel, signups: 0, downloaded: 0, paid: 0, revenue: {} };
    entry.signups += 1;
    if (downloads.has(account.id)) entry.downloaded += 1;
    if (paid.has(account.id)) entry.paid += 1;
    for (const [currency, amount] of Object.entries(revenueByUser.get(account.id) ?? {})) entry.revenue[currency] = (entry.revenue[currency] ?? 0) + amount;
    channels.set(channel, entry);
  }

  // Campaigns (utm_campaign) that brought sign-ups, for links the team tagged themselves.
  const campaigns = new Map<string, { campaign: string; signups: number; paid: number }>();
  for (const account of cohort) {
    const name = sourceByUser.get(account.id)?.utm_campaign;
    if (!name) continue;
    const entry = campaigns.get(name) ?? { campaign: name, signups: 0, paid: 0 };
    entry.signups += 1;
    if (paid.has(account.id)) entry.paid += 1;
    campaigns.set(name, entry);
  }

  return {
    steps,
    channels: [...channels.values()].sort((a, b) => b.paid - a.paid || b.signups - a.signups),
    campaigns: [...campaigns.values()].sort((a, b) => b.signups - a.signups),
    trackingReady: acquisition.ready && milestones.ready,
    trackedSignups: cohort.filter((account) => sourceByUser.has(account.id)).length,
  };
}
