import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { publicMediaUrl } from "@/lib/templates/repository";

const DAY_MS = 24 * 60 * 60 * 1000;

export const RANGES = [7, 30, 90] as const;
export type RangeDays = (typeof RANGES)[number];

export function parseRange(value: string | string[] | undefined): RangeDays {
  const days = Number(Array.isArray(value) ? value[0] : value);
  return (RANGES as readonly number[]).includes(days) ? (days as RangeDays) : 30;
}

/** Money is kept per currency: rupees and dollars are never added together. */
export type MoneyByCurrency = Record<string, number>;

export type PurchaseRow = {
  id: string;
  user_id: string;
  plan_id: PlanId;
  billing_type: "subscription" | "one_time";
  gateway: Gateway;
  status: string;
  amount: number;
  currency: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
};

// A checkout that was never paid. Everything else (active, completed, paused, halted, cancelled) took money once.
const NEVER_PAID = new Set(["created", "authenticated", "failed"]);

export function isPaid(row: PurchaseRow) {
  return !NEVER_PAID.has(row.status);
}

/** Same rule as hasActiveSubscription: paid, and the paid period hasn't ended (lifetime never ends). */
export function isActive(row: PurchaseRow, now = Date.now()) {
  return (row.status === "active" || row.status === "completed") && (!row.current_period_end || new Date(row.current_period_end).getTime() > now);
}

export type SubscriptionState = "active" | "cancelling" | "ended" | "unpaid";

export function subscriptionState(row: PurchaseRow, now = Date.now()): SubscriptionState {
  if (!isPaid(row)) return "unpaid";
  if (!isActive(row, now)) return "ended";
  return row.cancel_at_period_end ? "cancelling" : "active";
}

function addMoney(target: MoneyByCurrency, currency: string, amount: number) {
  target[currency] = (target[currency] ?? 0) + amount;
}

/** Every purchase, a thousand rows at a time (the API's page limit). */
export async function listAllPurchases(supabase: SupabaseClient = createSupabaseServiceRoleClient()) {
  const rows: PurchaseRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("purchases")
      .select("id, user_id, plan_id, billing_type, gateway, status, amount, currency, current_period_end, cancel_at_period_end, created_at")
      // Etsy is no longer offered; its old unpaid requests are left out of the dashboard entirely.
      .neq("gateway", "etsy")
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error(`Unable to load purchases: ${error.message}`);
    rows.push(...((data ?? []) as PurchaseRow[]));
    if (!data || data.length < 1000) return rows;
  }
}

/** Emails for a handful of users (one lookup each), for tables that show who bought. */
export async function emailsFor(userIds: string[]) {
  const supabase = createSupabaseServiceRoleClient();
  const unique = [...new Set(userIds)];
  const results = await Promise.all(unique.map((id) => supabase.auth.admin.getUserById(id).then(({ data }) => [id, data.user?.email ?? null] as const, () => [id, null] as const)));
  return new Map(results);
}

async function countRows(query: PromiseLike<{ count: number | null; error: { message: string } | null }>) {
  const { count, error } = await query;
  return error ? null : count ?? 0;
}

export type DailyPoint = { day: string; downloads: number; prints: number; signups: number; monthly: number; yearly: number; lifetime: number };

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export async function getOverview(rangeDays: RangeDays) {
  const supabase = createSupabaseServiceRoleClient();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  // Whole days: the range starts at midnight (UTC) rangeDays - 1 days ago, so today is the last bar.
  const startDate = new Date(new Date(nowIso.slice(0, 10)).getTime() - (rangeDays - 1) * DAY_MS);
  const since = startDate.getTime();
  const previousSince = since - rangeDays * DAY_MS;
  const sinceIso = startDate.toISOString();

  const [purchases, activity, top, usersTotal, usersNew, usersPrevious, trialsActive, instagramActive, instagramPending, published, drafts, downloadsTotal] = await Promise.all([
    listAllPurchases(supabase),
    supabase.rpc("admin_daily_activity", { p_since: sinceIso }),
    supabase.rpc("admin_top_downloaded_templates", { p_since: sinceIso, p_limit: 8 }),
    countRows(supabase.from("user_profiles").select("user_id", { count: "exact", head: true }).eq("is_test", false)),
    countRows(supabase.from("user_profiles").select("user_id", { count: "exact", head: true }).eq("is_test", false).gte("created_at", sinceIso)),
    countRows(supabase.from("user_profiles").select("user_id", { count: "exact", head: true }).eq("is_test", false).gte("created_at", new Date(previousSince).toISOString()).lt("created_at", sinceIso)),
    countRows(supabase.from("free_trials").select("user_id", { count: "exact", head: true }).gt("ends_at", nowIso)),
    countRows(supabase.from("instagram_subscriptions").select("user_id", { count: "exact", head: true }).gt("access_until", nowIso)),
    countRows(supabase.from("instagram_subscriptions").select("user_id", { count: "exact", head: true }).eq("status", "pending")),
    countRows(supabase.from("templates").select("id", { count: "exact", head: true }).eq("status", "published")),
    countRows(supabase.from("templates").select("id", { count: "exact", head: true }).eq("status", "draft")),
    countRows(supabase.from("template_download_events").select("id", { count: "exact", head: true }).eq("is_test", false).gte("created_at", sinceIso)),
  ]);

  // Revenue counts each purchase once, on the day it was first paid. Renewals of a subscription aren't stored as
  // separate payments, so this is new sales, not everything the gateways collected.
  const revenue: MoneyByCurrency = {};
  const revenuePrevious: MoneyByCurrency = {};
  const revenueAllTime: MoneyByCurrency = {};
  const mrr: MoneyByCurrency = {};
  const activeByPlan: Record<PlanId, number> = { monthly: 0, yearly: 0, lifetime: 0 };
  const activeByGateway: Partial<Record<Gateway, number>> = {};
  let sales = 0;
  let salesPrevious = 0;
  let cancelling = 0;

  const days = new Map<string, DailyPoint>();
  for (let time = since; time <= now; time += DAY_MS) {
    const key = dayKey(new Date(time));
    days.set(key, { day: key, downloads: 0, prints: 0, signups: 0, monthly: 0, yearly: 0, lifetime: 0 });
  }

  for (const row of purchases) {
    if (!isPaid(row)) continue;
    const created = new Date(row.created_at).getTime();
    addMoney(revenueAllTime, row.currency, row.amount);
    if (created >= since) {
      addMoney(revenue, row.currency, row.amount);
      sales += 1;
      const point = days.get(dayKey(new Date(created)));
      if (point) point[row.plan_id] += 1;
    } else if (created >= previousSince) {
      addMoney(revenuePrevious, row.currency, row.amount);
      salesPrevious += 1;
    }
    if (isActive(row, now)) {
      activeByPlan[row.plan_id] += 1;
      activeByGateway[row.gateway] = (activeByGateway[row.gateway] ?? 0) + 1;
      if (row.cancel_at_period_end) cancelling += 1;
      // What renews each month: monthly plans in full, a twelfth of yearly ones. Lifetime never renews.
      else if (row.plan_id === "monthly") addMoney(mrr, row.currency, row.amount);
      else if (row.plan_id === "yearly") addMoney(mrr, row.currency, Math.round(row.amount / 12));
    }
  }

  // PGRST202: the admin_daily_activity migration hasn't been applied yet. The totals above still work.
  const activityReady = !activity.error;
  for (const row of (activity.data ?? []) as { day: string; downloads: number; prints: number; signups: number }[]) {
    const point = days.get(row.day);
    if (!point) continue;
    point.downloads = Number(row.downloads);
    point.prints = Number(row.prints);
    point.signups = Number(row.signups);
  }

  const topRows = (top.data ?? []) as { template_id: string; downloads: number }[];
  const { data: topTemplates } = topRows.length
    ? await supabase.from("templates").select("id, title, slug, thumbnail_path").in("id", topRows.map((row) => row.template_id))
    : { data: [] };
  const templateById = new Map((topTemplates ?? []).map((template) => [template.id, template]));

  const recentPaid = purchases.filter(isPaid).slice(0, 8);
  const emails = await emailsFor(recentPaid.map((row) => row.user_id));

  const activePaid = activeByPlan.monthly + activeByPlan.yearly + activeByPlan.lifetime;
  const series = [...days.values()];

  return {
    rangeDays,
    revenue,
    revenuePrevious,
    revenueAllTime,
    mrr,
    sales,
    salesPrevious,
    activePaid,
    activeByPlan,
    activeByGateway,
    cancelling,
    trialsActive,
    instagramActive,
    instagramPending,
    usersTotal,
    usersNew,
    usersPrevious,
    published,
    drafts,
    downloads: activityReady ? series.reduce((sum, point) => sum + point.downloads, 0) : downloadsTotal,
    prints: activityReady ? series.reduce((sum, point) => sum + point.prints, 0) : null,
    activityReady,
    series,
    topTemplates: topRows.map((row) => {
      const template = templateById.get(row.template_id);
      return { id: row.template_id, title: template?.title ?? "Deleted template", slug: template?.slug ?? null, thumbnailUrl: publicMediaUrl(template?.thumbnail_path ?? null), downloads: Number(row.downloads) };
    }),
    recent: recentPaid.map((row) => ({ ...row, email: emails.get(row.user_id) ?? null, state: subscriptionState(row, now) })),
  };
}

export type Overview = Awaited<ReturnType<typeof getOverview>>;

export function planName(planId: PlanId) {
  return PLAN_DETAILS[planId]?.name ?? planId;
}

const GATEWAY_NAMES: Record<string, string> = { razorpay: "Razorpay", paypal: "PayPal", stripe: "Stripe" };

export function gatewayName(gateway: string) {
  return GATEWAY_NAMES[gateway] ?? gateway;
}

const PERIOD_DAYS: Partial<Record<PlanId, number>> = { monthly: 30.44, yearly: 365.25 };

/**
 * How many times a plan has been paid for: the first payment plus each renewal. Payments aren't stored one by one
 * (the webhooks only move the end date forward), so it is worked out from when the plan started and how far ahead it
 * is paid: a monthly plan started 1 Sept and paid until 1 Dec has been paid 3 times.
 */
export function paymentsMade(row: PurchaseRow) {
  if (!isPaid(row)) return 0;
  const days = PERIOD_DAYS[row.plan_id];
  if (!days || row.billing_type === "one_time" || !row.current_period_end) return 1;
  const covered = (new Date(row.current_period_end).getTime() - new Date(row.created_at).getTime()) / DAY_MS;
  return Math.max(1, Math.round(covered / days));
}

/** How many different crafts each person has downloaded, by user id. Test accounts are left out. */
export async function downloadsByUser(supabase: SupabaseClient = createSupabaseServiceRoleClient()) {
  const counts = new Map<string, number>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("template_downloads").select("user_id").eq("is_test", false).order("created_at").range(from, from + 999);
    if (error) throw new Error(`Unable to load downloads: ${error.message}`);
    for (const row of data ?? []) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
    if (!data || data.length < 1000) return counts;
  }
}

export type RecordedPayments = { count: number; paid: MoneyByCurrency };

/**
 * Payments saved by the payment webhooks, per purchase. Empty before migration 202612170005 runs, and for payments
 * made before it, which is why the Users page also works them out (see paymentsMade).
 */
export async function recordedPaymentsByPurchase(supabase: SupabaseClient = createSupabaseServiceRoleClient()) {
  const byPurchase = new Map<string, RecordedPayments>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("purchase_payments").select("purchase_id, amount, currency").order("paid_at").range(from, from + 999);
    if (error) return byPurchase;
    for (const row of data ?? []) {
      const entry = byPurchase.get(row.purchase_id) ?? { count: 0, paid: {} };
      entry.count += 1;
      entry.paid[row.currency] = (entry.paid[row.currency] ?? 0) + row.amount;
      byPurchase.set(row.purchase_id, entry);
    }
    if (!data || data.length < 1000) return byPurchase;
  }
}
