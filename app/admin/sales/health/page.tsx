import { Crown, Repeat, TrendingDown, Wallet } from "lucide-react";

import { EmptyState, KpiTile, MoneyList, moneyText, PageHeader, Panel, shortDate } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { loadHealth } from "@/lib/admin/health";

export const metadata = { title: "Subscription health" };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
const monthLabel = (month: string) => new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
const COHORT_COLUMNS = "md:grid-cols-[minmax(0,1fr)_90px_90px_110px_minmax(0,1fr)]";

export default async function SubscriptionHealthPage() {
  await requireAdmin();
  const health = await loadHealth();
  const { renewals, churn } = health;
  const monthMax = Math.max(1, ...health.months.map((month) => Object.values(month.money).reduce((sum, value) => sum + value, 0)));
  const renewalRows = [
    { label: "Renewed at least once", detail: "Monthly plans over a month old that paid a 2nd time", ...renewals.month2 },
    { label: "Still paying after 2 months", detail: "Monthly plans over 2 months old that paid a 3rd time", ...renewals.month3 },
    { label: "Still paying after 3 months", detail: "Monthly plans over 3 months old that paid a 4th time", ...renewals.month4 },
  ];

  return (
    <>
      <PageHeader title="Subscription health" description="Whether paying customers stay: recurring revenue, plans that stop, renewals and what a customer is worth." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={Wallet} label="Monthly recurring revenue" value={<MoneyList money={health.mrr} empty="₹0" />} detail={Object.keys(health.mrrCancelling).length ? `Plus ${moneyText(health.mrrCancelling)} from ${health.cancellingCount} cancelling` : `${health.activeCount} running ${health.activeCount === 1 ? "plan" : "plans"}, yearly counted per month`} />
        <KpiTile tone="plain" icon={TrendingDown} label="Churn, last 30 days" value={churn.rate === null ? "—" : `${Math.round(churn.rate * 100)}%`} detail={`${churn.stopped} stopped, of ${churn.runningThen} running 30 days ago`} />
        <KpiTile tone="plain" icon={Repeat} label="Renewed at least once" value={percent(renewals.month2.kept, renewals.month2.eligible)} detail={renewals.month2.eligible ? `${renewals.month2.kept} of ${renewals.month2.eligible} monthly plans` : "No monthly plan is a month old yet"} />
        <KpiTile tone="plain" icon={Crown} label="Value per customer" value={<MoneyList money={Object.fromEntries(Object.entries(health.ltv).map(([currency, entry]) => [currency, Math.round(entry.average)]))} empty="—" />} detail={`Average paid so far, ${health.payingCustomers} paying ${health.payingCustomers === 1 ? "customer" : "customers"}`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title="Money collected" description={`Per month. ${health.recordingSince ? `Renewals counted since ${shortDate.format(new Date(health.recordingSince))}` : "Renewals are counted once the payment webhooks record them"}; before that, only first payments.`}>
          <ul className="space-y-2">
            {health.months.map((month) => {
              const total = Object.values(month.money).reduce((sum, value) => sum + value, 0);
              return (
                <li key={month.month} className="grid grid-cols-[80px_minmax(0,1fr)_minmax(0,140px)] items-center gap-3 rounded-lg bg-white p-3">
                  <span className="text-sm font-semibold">{monthLabel(month.month)}</span>
                  <span className="block h-2 overflow-hidden rounded-full bg-[#f2f2f2]"><span className="block h-full rounded-full bg-brand" style={{ width: `${(total / monthMax) * 100}%` }} /></span>
                  <span className="text-right text-sm font-semibold tabular-nums">{moneyText(month.money, "—")}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-black/45">Rupees and dollars are kept apart, and the bars compare their raw amounts.</p>
        </Panel>

        <Panel title="Renewals" description="How many monthly customers keep paying">
          <ul className="space-y-2">
            {renewalRows.map((row) => (
              <li key={row.label} className="rounded-lg bg-white p-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{row.label}</span>
                    <span className="block text-xs text-black/55">{row.detail}</span>
                  </span>
                  <span className="shrink-0 text-right"><span className="text-lg font-semibold tabular-nums">{percent(row.kept, row.eligible)}</span><span className="block text-[11px] text-black/45">{row.kept} of {row.eligible}</span></span>
                </div>
                <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#f2f2f2]"><span className="block h-full rounded-full bg-brand" style={{ width: row.eligible ? `${(row.kept / row.eligible) * 100}%` : "0%" }} /></span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-black/45">{health.lifetimeCount} Lifetime {health.lifetimeCount === 1 ? "plan" : "plans"} sold, not counted here since they never renew.</p>
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="By month started" description="Plans grouped by the month they were bought: how many still run, and what they have paid">
          {health.cohorts.length ? (
            <div>
              <div className={`hidden gap-4 px-3 pb-2 text-xs font-semibold text-black/55 md:grid ${COHORT_COLUMNS}`}>
                <span>Started</span><span className="text-right">Plans</span><span className="text-right">Still running</span><span className="text-right">Payments</span><span className="text-right">Paid so far</span>
              </div>
              <ul className="space-y-2">
                {health.cohorts.map((row) => (
                  <li key={row.month} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-white p-3 ${COHORT_COLUMNS}`}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{monthLabel(row.month)}</span>
                      <span className="block text-xs text-black/55 md:hidden">{row.started} plans, {row.running} still running, {row.payments} payments</span>
                    </span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.started}</span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.running} <span className="text-black/45">({percent(row.running, row.started)})</span></span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.payments}</span>
                    <span className="text-right text-sm font-semibold tabular-nums">{moneyText(row.collected)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <EmptyState onPanel>No paid plans yet.</EmptyState>}
        </Panel>
      </div>
    </>
  );
}
