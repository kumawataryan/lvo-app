import "server-only";

import { isPaid, listAllPurchases, type MoneyByCurrency, type PurchaseRow } from "@/lib/admin/metrics";
import { listAllAuthUsers } from "@/lib/admin/users";
import type { PlanId } from "@/lib/payments/plans";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;

export type PaymentKind = "first" | "renewal" | "one_time";

export type PaymentRow = {
  id: string;
  userId: string;
  email: string | null;
  purchaseId: string;
  planId: PlanId;
  gateway: string;
  /** Smallest unit (paise, cents). */
  amount: number;
  currency: string;
  paidAt: string;
  kind: PaymentKind;
  /** "recorded": saved by a payment webhook. "plan": a first payment made before payments were recorded, read from the plan itself. */
  source: "recorded" | "plan";
  gatewayPaymentId: string | null;
};

type SavedPayment = { id: string; purchase_id: string; gateway: string; gateway_payment_id: string; amount: number; currency: string; paid_at: string };

async function listSavedPayments() {
  const rows: SavedPayment[] = [];
  const supabase = createSupabaseServiceRoleClient();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("purchase_payments").select("id, purchase_id, gateway, gateway_payment_id, amount, currency, paid_at").order("paid_at").range(from, from + 999);
    // Before migration 202612170005 there is no table: only the plans' first payments are shown.
    if (error) return rows;
    rows.push(...((data ?? []) as SavedPayment[]));
    if (!data || data.length < 1000) return rows;
  }
}

/**
 * Every payment, newest first: each one the webhooks saved, plus the first payment of plans paid before payments
 * were saved (read from the plan: its start date, amount and gateway). Renewals from before then aren't listed,
 * because their dates were never kept.
 */
export async function loadPayments() {
  const [purchases, saved, accounts] = await Promise.all([listAllPurchases(), listSavedPayments(), listAllAuthUsers()]);
  const emails = new Map(accounts.map((account) => [account.id, account.email ?? null]));
  const savedByPurchase = new Map<string, SavedPayment[]>();
  for (const row of saved) savedByPurchase.set(row.purchase_id, [...(savedByPurchase.get(row.purchase_id) ?? []), row]);

  const kindFor = (purchase: PurchaseRow, isFirst: boolean): PaymentKind => (purchase.billing_type === "one_time" ? "one_time" : isFirst ? "first" : "renewal");
  const payments: PaymentRow[] = [];

  for (const purchase of purchases) {
    if (!isPaid(purchase)) continue;
    const own = savedByPurchase.get(purchase.id) ?? [];
    // The earliest saved payment is the first one only if it came when the plan started; otherwise the first was
    // paid before payments were saved, and is shown from the plan.
    const firstSaved = isFirstPayment(purchase.created_at, own[0]?.paid_at);
    if (!firstSaved) {
      payments.push({
        id: `plan:${purchase.id}`,
        userId: purchase.user_id,
        email: emails.get(purchase.user_id) ?? null,
        purchaseId: purchase.id,
        planId: purchase.plan_id,
        gateway: purchase.gateway,
        amount: purchase.amount,
        currency: purchase.currency,
        paidAt: purchase.created_at,
        kind: kindFor(purchase, true),
        source: "plan",
        gatewayPaymentId: null,
      });
    }
    own.forEach((row, index) => {
      payments.push({
        id: row.id,
        userId: purchase.user_id,
        email: emails.get(purchase.user_id) ?? null,
        purchaseId: purchase.id,
        planId: purchase.plan_id,
        gateway: row.gateway,
        amount: row.amount,
        currency: row.currency,
        paidAt: row.paid_at,
        kind: kindFor(purchase, index === 0 && Boolean(firstSaved)),
        source: "recorded",
        gatewayPaymentId: row.gateway_payment_id,
      });
    });
  }

  // Saved payments whose plan is gone (a deleted account) aren't listed: they are reached only through a plan.
  payments.sort((a, b) => b.paidAt.localeCompare(a.paidAt));

  const failing = purchases.filter((purchase) => purchase.status === "halted").length;
  return { payments, failing, recordingSince: saved[0]?.paid_at ?? null };
}

/**
 * Whether the earliest saved payment of a plan is its first payment: only if it came when the plan started. Otherwise
 * the first was paid before payments were saved, and is shown (and invoiced) from the plan itself.
 */
export function isFirstPayment(planCreatedAt: string, earliestPaidAt: string | undefined) {
  return Boolean(earliestPaidAt) && Math.abs(new Date(earliestPaidAt!).getTime() - new Date(planCreatedAt).getTime()) < 2 * DAY_MS;
}

export function totals(rows: PaymentRow[]) {
  const money: MoneyByCurrency = {};
  for (const row of rows) money[row.currency] = (money[row.currency] ?? 0) + row.amount;
  return money;
}

/** Where to find this payment in the gateway's own dashboard (to refund it, for example). */
export function gatewayLink(row: Pick<PaymentRow, "gateway" | "gatewayPaymentId">) {
  if (!row.gatewayPaymentId) return null;
  if (row.gateway === "razorpay") return `https://dashboard.razorpay.com/app/payments/${encodeURIComponent(row.gatewayPaymentId)}`;
  if (row.gateway === "paypal") return `https://www.paypal.com/activity/payment/${encodeURIComponent(row.gatewayPaymentId)}`;
  return null;
}

export const KIND_LABELS: Record<PaymentKind, string> = { first: "First payment", renewal: "Renewal", one_time: "One-time" };

/** The filters the page and the CSV export share. month is "YYYY-MM" or "" for all time. */
export function filterPayments(rows: PaymentRow[], { month = "", gateway = "", kind = "", q = "" }: { month?: string; gateway?: string; kind?: string; q?: string }) {
  const text = q.trim().toLowerCase();
  return rows.filter((row) =>
    (!month || row.paidAt.slice(0, 7) === month)
    && (!gateway || row.gateway === gateway)
    && (!kind || row.kind === kind)
    && (!text || (row.email ?? "").toLowerCase().includes(text) || row.userId === text));
}
