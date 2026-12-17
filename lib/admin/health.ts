import "server-only";

import { isActive, isPaid, listAllPurchases, paymentsMade, recordedPaymentsByPurchase, type MoneyByCurrency, type PurchaseRow } from "@/lib/admin/metrics";
import { loadPayments } from "@/lib/admin/payments";

const DAY_MS = 24 * 60 * 60 * 1000;

function add(money: MoneyByCurrency, currency: string, amount: number) {
  money[currency] = (money[currency] ?? 0) + amount;
}

/** When a plan stopped: the end of its last paid period (or when it started, if that was never recorded). */
function endOf(row: PurchaseRow) {
  return new Date(row.current_period_end ?? row.created_at).getTime();
}

/**
 * How healthy the paid plans are: monthly recurring revenue, how many plans stop each month, how many renew, and
 * what a paying customer is worth on average. Amounts stay apart by currency (₹ and $ are never added together).
 */
export async function loadHealth(now = Date.now()) {
  const [purchases, recorded, { payments, recordingSince }] = await Promise.all([listAllPurchases(), recordedPaymentsByPurchase(), loadPayments()]);
  const paid = purchases.filter(isPaid);
  const subscriptions = paid.filter((row) => row.billing_type === "subscription");
  const active = subscriptions.filter((row) => isActive(row, now));

  // Monthly recurring revenue: each running plan's price per month. Plans set to stop at the end of their period are
  // shown apart, since that money is about to go.
  const mrr: MoneyByCurrency = {};
  const mrrCancelling: MoneyByCurrency = {};
  for (const row of active) {
    const perMonth = row.plan_id === "yearly" ? row.amount / 12 : row.amount;
    add(row.cancel_at_period_end ? mrrCancelling : mrr, row.currency, perMonth);
  }

  // Churn over the last 30 days: plans that stopped, out of the plans that were running 30 days ago.
  const windowStart = now - 30 * DAY_MS;
  const runningThen = subscriptions.filter((row) => new Date(row.created_at).getTime() <= windowStart && (isActive(row, now) || endOf(row) > windowStart));
  const stopped = subscriptions.filter((row) => !isActive(row, now) && endOf(row) > windowStart && endOf(row) <= now);
  const stoppedOfThen = stopped.filter((row) => new Date(row.created_at).getTime() <= windowStart).length;

  // How many payments each plan has made: the recorded ones, or worked out from its dates if more.
  const paymentsOf = (row: PurchaseRow) => Math.max(paymentsMade(row), recorded.get(row.id)?.count ?? 0);

  // Renewals: of monthly plans old enough to have renewed, how many did.
  const monthly = subscriptions.filter((row) => row.plan_id === "monthly");
  const oldEnough = (months: number) => monthly.filter((row) => now - new Date(row.created_at).getTime() >= months * 30.44 * DAY_MS);
  const renewal = (months: number) => {
    const group = oldEnough(months);
    return { eligible: group.length, kept: group.filter((row) => paymentsOf(row) > months).length };
  };

  // Lifetime value: everything paid so far by each paying customer, averaged per currency.
  const spentByUser = new Map<string, MoneyByCurrency>();
  for (const row of paid) {
    const saved = recorded.get(row.id);
    const spent = spentByUser.get(row.user_id) ?? {};
    if (saved && saved.count >= paymentsOf(row)) for (const [currency, amount] of Object.entries(saved.paid)) add(spent, currency, amount);
    else add(spent, row.currency, row.amount * paymentsOf(row));
    spentByUser.set(row.user_id, spent);
  }
  const ltv: Record<string, { average: number; customers: number }> = {};
  for (const spent of spentByUser.values()) {
    for (const [currency, amount] of Object.entries(spent)) {
      const entry = ltv[currency] ?? { average: 0, customers: 0 };
      entry.average = (entry.average * entry.customers + amount) / (entry.customers + 1);
      entry.customers += 1;
      ltv[currency] = entry;
    }
  }

  // Plans by the month they started: how many are still running and what they have paid.
  const cohorts = new Map<string, { month: string; started: number; running: number; payments: number; collected: MoneyByCurrency }>();
  for (const row of paid) {
    const month = row.created_at.slice(0, 7);
    const entry = cohorts.get(month) ?? { month, started: 0, running: 0, payments: 0, collected: {} };
    entry.started += 1;
    if (isActive(row, now)) entry.running += 1;
    entry.payments += paymentsOf(row);
    add(entry.collected, row.currency, row.amount * paymentsOf(row));
    cohorts.set(month, entry);
  }

  // Money collected per month, from the payments list (first payments and recorded renewals).
  const byMonth = new Map<string, MoneyByCurrency>();
  for (const row of payments) {
    const month = row.paidAt.slice(0, 7);
    const money = byMonth.get(month) ?? {};
    add(money, row.currency, row.amount);
    byMonth.set(month, money);
  }
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - (5 - index));
    const key = date.toISOString().slice(0, 7);
    return { month: key, money: byMonth.get(key) ?? {} };
  });

  return {
    mrr,
    mrrCancelling,
    activeCount: active.length,
    cancellingCount: active.filter((row) => row.cancel_at_period_end).length,
    lifetimeCount: paid.filter((row) => row.plan_id === "lifetime").length,
    churn: { runningThen: runningThen.length, stopped: stopped.length, rate: runningThen.length ? stoppedOfThen / runningThen.length : null },
    renewals: { month2: renewal(1), month3: renewal(2), month4: renewal(3) },
    ltv,
    payingCustomers: spentByUser.size,
    cohorts: [...cohorts.values()].sort((a, b) => b.month.localeCompare(a.month)).slice(0, 12),
    months,
    recordingSince,
  };
}
