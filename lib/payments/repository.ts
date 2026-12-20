import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";
import { notifyAdmins } from "@/lib/push/admin";

type PurchaseStatus = "created" | "authenticated" | "active" | "paused" | "halted" | "cancelled" | "completed" | "failed";

// Purchases are written only by the server (service role). Signed-in users can read their own rows but never
// insert or update them, otherwise anyone could grant themselves an "active" plan.
export async function createPendingPurchase(
  params: {
    userId: string;
    planId: PlanId;
    billingType: "subscription" | "one_time";
    gateway: Gateway;
    amount: number;
    currency: string;
    razorpayOrderId?: string;
    razorpaySubscriptionId?: string;
    paypalOrderId?: string;
    paypalSubscriptionId?: string;
    externalReference?: string;
  },
) {
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("purchases")
    .insert({
      user_id: params.userId,
      plan_id: params.planId,
      billing_type: params.billingType,
      gateway: params.gateway,
      amount: params.amount,
      currency: params.currency,
      razorpay_order_id: params.razorpayOrderId ?? null,
      razorpay_subscription_id: params.razorpaySubscriptionId ?? null,
      paypal_order_id: params.paypalOrderId ?? null,
      paypal_subscription_id: params.paypalSubscriptionId ?? null,
      external_reference: params.externalReference ?? null,
    })
    .select("id")
    .single();

  if (error) throw new Error(`Unable to record purchase: ${error.message}`);
  return data.id as string;
}

// Access ends when the paid period ends, even if the status still says active (e.g. after cancellation).
// Lifetime purchases have no period end, so they stay active.
function hasNotEnded() {
  return `current_period_end.is.null,current_period_end.gt.${new Date().toISOString()}`;
}

// Access given by hand from the admin (lib/access/granted.ts). Read with the service role, as visitors have no policy
// on that table: the user id passed here always comes from the signed-in session.
function grantedAccessQuery(userId: string, now: string) {
  return createSupabaseServiceRoleClient().from("granted_access").select("user_id").eq("user_id", userId).gt("access_until", now).maybeSingle();
}

export async function hasActiveSubscription(supabase: SupabaseClient, userId: string) {
  // A paid plan, a free-month trial, an approved Instagram subscription or access given by hand each grant access. They're checked at
  // once, since every page that shows download buttons waits on this.
  const now = new Date().toISOString();
  const [purchaseResult, trialResult, instagramResult, grantedResult] = await Promise.all([
    supabase
      .from("purchases")
      .select("id")
      .eq("user_id", userId)
      .in("status", ["active", "completed"])
      .or(hasNotEnded())
      .limit(1)
      .maybeSingle(),
    supabase
      .from("free_trials")
      .select("user_id")
      .eq("user_id", userId)
      .gt("ends_at", now)
      .maybeSingle(),
    supabase
      .from("instagram_subscriptions")
      .select("user_id")
      .eq("user_id", userId)
      .gt("access_until", now)
      .maybeSingle(),
    grantedAccessQuery(userId, now),
  ]);

  if (purchaseResult.data) return true;
  if (purchaseResult.error) throw new Error(`Unable to check subscription: ${purchaseResult.error.message}`);
  return Boolean(trialResult.data || instagramResult.data || grantedResult.data);
}

export async function findPurchaseByRazorpayId(field: "razorpay_order_id" | "razorpay_subscription_id", value: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("purchases").select("id, user_id, plan_id, billing_type").eq(field, value).maybeSingle();
  if (error) throw new Error(`Unable to look up purchase: ${error.message}`);
  return data;
}

export async function findPurchaseByPaypalId(field: "paypal_order_id" | "paypal_subscription_id", value: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("purchases").select("id, user_id, plan_id, billing_type").eq(field, value).maybeSingle();
  if (error) throw new Error(`Unable to look up purchase: ${error.message}`);
  return data;
}

export async function findPurchaseById(id: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("purchases").select("id, user_id, plan_id, billing_type").eq("id", id).maybeSingle();
  if (error) throw new Error(`Unable to look up purchase: ${error.message}`);
  return data;
}

export async function getActivePurchase(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("purchases")
    .select(
      "id, plan_id, billing_type, gateway, status, amount, currency, razorpay_subscription_id, paypal_subscription_id, external_reference, current_period_end, cancel_at_period_end, created_at",
    )
    .eq("user_id", userId)
    .in("status", ["active", "completed"])
    .or(hasNotEnded())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`Unable to load subscription: ${error.message}`);
  return data;
}

/**
 * The active paid plan (if any) and whether anything grants access, for pages that need both. One batch of three
 * queries, where getActivePurchase plus hasActiveSubscription asked about purchases twice.
 */
export async function getAccess(supabase: SupabaseClient, userId: string) {
  const now = new Date().toISOString();
  const [purchase, trial, instagram, granted] = await Promise.all([
    getActivePurchase(supabase, userId),
    supabase.from("free_trials").select("user_id").eq("user_id", userId).gt("ends_at", now).maybeSingle(),
    supabase.from("instagram_subscriptions").select("user_id").eq("user_id", userId).gt("access_until", now).maybeSingle(),
    grantedAccessQuery(userId, now),
  ]);
  return { purchase, subscribed: Boolean(purchase || trial.data || instagram.data || granted.data) };
}

export async function markPurchaseStatus(
  id: string,
  updates: {
    status: PurchaseStatus;
    razorpayPaymentId?: string;
    currentPeriodEnd?: string | null;
    cancelAtPeriodEnd?: boolean;
  },
) {
  const supabase = createSupabaseServiceRoleClient();
  const fields = {
    status: updates.status,
    ...(updates.razorpayPaymentId ? { razorpay_payment_id: updates.razorpayPaymentId } : {}),
    ...(updates.currentPeriodEnd !== undefined ? { current_period_end: updates.currentPeriodEnd } : {}),
    ...(updates.cancelAtPeriodEnd !== undefined ? { cancel_at_period_end: updates.cancelAtPeriodEnd } : {}),
  };

  // A purchase becoming paid for the first time is a new subscriber. Updating only rows that were never paid
  // makes this atomic, so the verify route and the webhook racing each other still notify once, and renewals
  // (already active) never do.
  if (PAID_STATUSES.includes(updates.status)) {
    const { data: activated, error } = await supabase
      .from("purchases")
      .update(fields)
      .eq("id", id)
      .in("status", NEVER_PAID_STATUSES)
      .select("plan_id, gateway, amount, currency")
      .maybeSingle();
    if (error) throw new Error(`Unable to update purchase: ${error.message}`);
    if (activated) {
      await notifyNewSubscriber(activated);
      return;
    }
  }

  const { error } = await supabase.from("purchases").update(fields).eq("id", id);
  if (error) throw new Error(`Unable to update purchase: ${error.message}`);
}

const PAID_STATUSES: PurchaseStatus[] = ["active", "completed"];
// Only checkouts that were never paid count as new subscribers; a paused plan resuming does not.
const NEVER_PAID_STATUSES: PurchaseStatus[] = ["created", "authenticated", "failed"];

async function notifyNewSubscriber(purchase: { plan_id: PlanId; gateway: Gateway; amount: number; currency: string }) {
  const plan = PLAN_DETAILS[purchase.plan_id]?.name ?? purchase.plan_id;
  const price = new Intl.NumberFormat("en-IN", { style: "currency", currency: purchase.currency, maximumFractionDigits: 2 }).format(purchase.amount / 100);
  const gateway = purchase.gateway.charAt(0).toUpperCase() + purchase.gateway.slice(1);
  await notifyAdmins({ title: "New subscriber 🎉", body: `${plan} plan · ${price} via ${gateway}`, url: "/" });
}

export async function setCancelAtPeriodEnd(id: string, cancelAtPeriodEnd: boolean) {
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.from("purchases").update({ cancel_at_period_end: cancelAtPeriodEnd }).eq("id", id);
  if (error) throw new Error(`Unable to update purchase: ${error.message}`);
}
