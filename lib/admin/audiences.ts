import "server-only";

import { isActive, isPaid, listAllPurchases, type PurchaseRow } from "@/lib/admin/metrics";
import { listAllAuthUsers } from "@/lib/admin/users";
import { abandonedCheckouts } from "@/lib/email/checkout-nudge";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The groups of customers the team can email in one go. Worked out from live data each time, never from a saved list. */
export const AUDIENCES = [
  { key: "renewing_soon", label: "Renewing in 7 days", detail: "Paid plans that renew automatically within a week." },
  { key: "ending_soon", label: "Plan ending in 7 days", detail: "Cancelled plans whose access ends within a week." },
  { key: "payment_failed", label: "Payment failed", detail: "Renewals the bank or card refused." },
  { key: "subscribers", label: "All paying customers", detail: "Everyone on a paid plan right now." },
  { key: "checkout_abandoned", label: "Started checkout, didn't pay", detail: "Opened a plan's checkout in the last 30 days but didn't finish, and have no plan." },
  { key: "former", label: "Former customers", detail: "Paid before, no plan now." },
  { key: "trial_active", label: "On a free trial", detail: "Free month still running." },
  { key: "trial_ended", label: "Trial ended, didn't buy", detail: "Free month over, no plan since." },
  { key: "free", label: "Never paid", detail: "Accounts that never bought or tried a plan." },
  { key: "instagram", label: "Instagram subscribers", detail: "Approved Instagram access, not expired." },
  { key: "everyone", label: "Everyone", detail: "Every account with an email." },
] as const;

export type AudienceKey = (typeof AUDIENCES)[number]["key"];

export function isAudienceKey(value: unknown): value is AudienceKey {
  return AUDIENCES.some((audience) => audience.key === value);
}

export type Recipient = {
  userId: string;
  email: string;
  /** Parent's name from their profile, if they gave one. */
  name: string | null;
  /** The date that matters for this group (renewal, end of plan or trial), if any. */
  date: string | null;
};

/**
 * Everyone in every group, plus how many people have unsubscribed (they are left out of every group).
 * One pass over accounts, purchases, trials and Instagram access, so the page can show all the counts at once.
 */
export async function loadAudiences(now = Date.now()) {
  const supabase = createSupabaseServiceRoleClient();
  const nowIso = new Date(now).toISOString();
  const [accounts, purchases, trials, instagram, profiles, optedOut] = await Promise.all([
    listAllAuthUsers(),
    listAllPurchases(supabase),
    supabase.from("free_trials").select("user_id, ends_at").limit(10000),
    supabase.from("instagram_subscriptions").select("user_id, access_until").eq("status", "approved").gt("access_until", nowIso).limit(10000),
    supabase.from("user_profiles").select("user_id, parent_name").limit(10000),
    supabase.from("email_leads").select("email").not("unsubscribed_at", "is", null).limit(10000),
  ]);

  const unsubscribed = new Set((optedOut.data ?? []).map((row) => row.email.toLowerCase()));
  const names = new Map((profiles.data ?? []).map((row) => [row.user_id as string, (row.parent_name as string | null) ?? null]));
  const trialByUser = new Map((trials.data ?? []).map((row) => [row.user_id as string, row.ends_at as string]));
  const instagramByUser = new Map((instagram.data ?? []).map((row) => [row.user_id as string, row.access_until as string]));

  const abandoned = abandonedCheckouts(purchases, now);
  const byUser = new Map<string, PurchaseRow[]>();
  for (const row of purchases) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);

  const groups = Object.fromEntries(AUDIENCES.map((audience) => [audience.key, [] as Recipient[]])) as Record<AudienceKey, Recipient[]>;
  let skipped = 0;

  for (const account of accounts) {
    const email = account.email?.toLowerCase();
    if (!email) continue;
    if (unsubscribed.has(email)) {
      skipped += 1;
      continue;
    }
    const base = { userId: account.id, email, name: names.get(account.id) ?? null };
    const added = new Set<AudienceKey>();
    // Once per group, even with two plans.
    const add = (key: AudienceKey, date: string | null = null) => {
      if (added.has(key)) return;
      added.add(key);
      groups[key].push({ ...base, date });
    };

    const rows = byUser.get(account.id) ?? [];
    const active = rows.filter((row) => isActive(row, now));
    const paidEver = rows.some(isPaid);
    const trialEnds = trialByUser.get(account.id);
    const trialRunning = trialEnds ? new Date(trialEnds).getTime() > now : false;

    add("everyone");
    if (active.length) add("subscribers", active[0].current_period_end);
    for (const row of active) {
      if (!row.current_period_end || row.plan_id === "lifetime") continue;
      const daysLeft = (new Date(row.current_period_end).getTime() - now) / DAY_MS;
      if (daysLeft > 7) continue;
      add(row.cancel_at_period_end ? "ending_soon" : "renewing_soon", row.current_period_end);
    }
    if (!active.length && rows.some((row) => row.status === "halted")) add("payment_failed");
    const leftCheckout = abandoned.get(account.id);
    if (leftCheckout && now - new Date(leftCheckout.startedAt).getTime() <= 30 * DAY_MS) add("checkout_abandoned", leftCheckout.startedAt);
    if (!active.length && paidEver) add("former");
    if (trialRunning) add("trial_active", trialEnds!);
    if (trialEnds && !trialRunning && !paidEver && !instagramByUser.has(account.id)) add("trial_ended", trialEnds);
    if (!paidEver && !trialEnds && !instagramByUser.has(account.id)) add("free");
    if (instagramByUser.has(account.id)) add("instagram", instagramByUser.get(account.id)!);
  }

  return { groups, unsubscribed: skipped };
}

export type Person = Recipient & {
  /** True when they unsubscribed: dashboard emails can't go to them. */
  unsubscribed: boolean;
  hasPush: boolean;
  /** Their plan in words, to tell the admin who this is. */
  status: string;
};

/**
 * One account, ready to email on its own: name, the date that matters for them (plan end, else trial end, else
 * Instagram access end), and whether they unsubscribed. Null when the account is gone or has no email.
 */
export async function personFor(userId: string): Promise<Person | null> {
  const supabase = createSupabaseServiceRoleClient();
  const { data: { user } } = await supabase.auth.admin.getUserById(userId).catch(() => ({ data: { user: null } }));
  const email = user?.email?.toLowerCase();
  if (!user || !email) return null;

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const [purchases, trial, instagram, profile, optedOut, devices] = await Promise.all([
    supabase.from("purchases").select("plan_id, status, current_period_end, cancel_at_period_end").eq("user_id", userId).neq("gateway", "etsy").order("created_at", { ascending: false }),
    supabase.from("free_trials").select("ends_at").eq("user_id", userId).maybeSingle(),
    supabase.from("instagram_subscriptions").select("access_until").eq("user_id", userId).eq("status", "approved").gt("access_until", nowIso).maybeSingle(),
    supabase.from("user_profiles").select("parent_name").eq("user_id", userId).maybeSingle(),
    supabase.from("email_leads").select("email").eq("email", email).not("unsubscribed_at", "is", null).maybeSingle(),
    supabase.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", userId),
  ]);

  const active = (purchases.data ?? []).find((row) => (row.status === "active" || row.status === "completed") && (!row.current_period_end || new Date(row.current_period_end).getTime() > now));
  // A checkout that was opened but never paid doesn't make someone a former customer.
  const paidBefore = (purchases.data ?? []).some((row) => !["created", "authenticated", "failed"].includes(row.status));
  const trialEnds = trial.data?.ends_at && new Date(trial.data.ends_at).getTime() > now ? trial.data.ends_at : null;
  const status = active
    ? `${active.plan_id === "lifetime" ? "Lifetime" : active.plan_id === "yearly" ? "Yearly" : "Monthly"} plan${active.cancel_at_period_end ? ", cancelling" : ""}`
    : trialEnds ? "Free trial" : instagram.data ? "Instagram access" : paidBefore ? "No plan now" : "Free";

  return {
    userId,
    email,
    name: (profile.data?.parent_name as string | null) ?? null,
    date: active?.current_period_end ?? trialEnds ?? instagram.data?.access_until ?? null,
    unsubscribed: Boolean(optedOut.data),
    hasPush: (devices.count ?? 0) > 0,
    status,
  };
}
