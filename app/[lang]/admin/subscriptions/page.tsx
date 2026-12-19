import { Suspense } from "react";
import { Crown, Gift, Wallet } from "lucide-react";

import { FilterBar, FilterPills, Pagination } from "@/components/admin/filter-bar";
import { GatewayLabel } from "@/components/admin/gateway";
import { InstagramGlyph } from "@/components/instagram-glyph";
import { Avatar, EmptyState, formatMoney, KpiTile, MoneyList, PageHeader, Panel, shortDate, StateBadge } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { emailsFor, gatewayName, isPaid, listAllPurchases, planName, subscriptionState, type MoneyByCurrency } from "@/lib/admin/metrics";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const metadata = { title: "Subscriptions" };

const PAGE_SIZE = 25;
const STATES = ["active", "cancelling", "ended", "unpaid"] as const;
const STATE_LABELS = { active: "Active", cancelling: "Cancelling", ended: "Ended", unpaid: "Not paid" } as const;
const PLANS = ["monthly", "yearly", "lifetime"] as const;

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function SubscriptionsPage({ searchParams }: PageProps<"/[lang]/admin/subscriptions">) {
  await requireAdmin();
  const params = await searchParams;
  const state = one(params.state);
  const plan = one(params.plan);
  const gateway = one(params.gateway);
  const page = Math.max(1, Number(one(params.page)) || 1);

  const supabase = createSupabaseServiceRoleClient();
  const nowIso = new Date().toISOString();
  const [purchases, trials, instagram] = await Promise.all([
    listAllPurchases(supabase),
    supabase.from("free_trials").select("user_id", { count: "exact", head: true }).gt("ends_at", nowIso),
    supabase.from("instagram_subscriptions").select("user_id", { count: "exact", head: true }).gt("access_until", nowIso),
  ]);

  const now = Date.now();
  const rows = purchases.map((row) => ({ ...row, state: subscriptionState(row, now) }));
  const lifetimeRevenue: MoneyByCurrency = {};
  for (const row of rows) if (isPaid(row)) lifetimeRevenue[row.currency] = (lifetimeRevenue[row.currency] ?? 0) + row.amount;
  const stateCounts = Object.fromEntries(STATES.map((key) => [key, rows.filter((row) => row.state === key).length])) as Record<(typeof STATES)[number], number>;
  const gateways = [...new Set(rows.map((row) => row.gateway))].sort();

  // By default, unpaid checkouts (abandoned payment pages) are left out: they aren't subscriptions.
  const filtered = rows.filter((row) => (state ? row.state === state : row.state !== "unpaid") && (!plan || row.plan_id === plan) && (!gateway || row.gateway === gateway));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const emails = await emailsFor(shown.map((row) => row.user_id));

  return (
    <>
      <PageHeader title="Subscriptions" description="Every paid plan from every payment method. Amounts are what was charged at checkout." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={Wallet} label="Revenue, all time" value={<MoneyList money={lifetimeRevenue} empty={formatMoney(0, "INR")} />} detail="First payment of each plan" />
        <KpiTile tone="plain" icon={Crown} label="Paid plans active" value={stateCounts.active + stateCounts.cancelling} detail={`${stateCounts.cancelling} cancelling at period end`} />
        <KpiTile tone="plain" icon={Gift} label="Free trials" value={trials.count ?? 0} detail="One-month trials running now" />
        <KpiTile tone="plain" icon={InstagramGlyph} label="Instagram" value={instagram.count ?? 0} detail="Approved and not expired" href="/admin/subscriptions/instagram" />
      </div>

      <div className="mt-6">
      <Suspense fallback={null}>
        <FilterBar>
          <FilterPills name="state" value={state} options={[{ value: "", label: "All paid" }, ...STATES.map((key) => ({ value: key, label: STATE_LABELS[key], count: stateCounts[key] }))]} />
          <FilterPills name="plan" value={plan} options={[{ value: "", label: "Every plan" }, ...PLANS.map((key) => ({ value: key, label: planName(key) }))]} />
          {gateways.length > 1 ? <FilterPills name="gateway" value={gateway} options={[{ value: "", label: "Any method" }, ...gateways.map((key) => ({ value: key, label: <GatewayLabel gateway={key} /> }))]} /> : null}
        </FilterBar>
      </Suspense>
      </div>

      <Panel title="All plans" description={`${filtered.length} ${filtered.length === 1 ? "plan" : "plans"} match`}>

        {shown.length ? (
          <div>
            <div className="hidden grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_100px] gap-4 px-3 pb-2 text-xs font-semibold text-black/55 lg:grid">
              <span>Customer</span><span>Plan</span><span>Status</span><span>Started</span><span>Renews or ends</span><span className="text-right">Amount</span>
            </div>
            <ul className="space-y-2">
              {shown.map((row) => {
                const email = emails.get(row.user_id) ?? null;
                return (
                  <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg bg-white p-3 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_100px]">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar userId={row.user_id} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{email ?? "Unknown customer"}</span>
                        <span className="block truncate text-[13px] text-black/55 lg:hidden">{planName(row.plan_id)}, {gatewayName(row.gateway)}</span>
                      </span>
                    </span>
                    <span className="hidden text-sm font-medium lg:block">{planName(row.plan_id)}<span className="mt-0.5 block text-xs text-black/55"><GatewayLabel gateway={row.gateway} iconClassName="h-3.5 w-3.5" /></span></span>
                    <span className="hidden lg:block"><StateBadge state={row.state} /></span>
                    <span className="hidden text-sm text-black/55 lg:block">{shortDate.format(new Date(row.created_at))}</span>
                    <span className="hidden text-sm text-black/55 lg:block">{row.plan_id === "lifetime" ? "Never ends" : row.current_period_end ? shortDate.format(new Date(row.current_period_end)) : "—"}</span>
                    <span className="flex flex-col items-end gap-1 text-right">
                      <span className="text-base font-semibold tabular-nums">{formatMoney(row.amount, row.currency)}</span>
                      <span className="lg:hidden"><StateBadge state={row.state} /></span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : <EmptyState onPanel>No plans match these filters. Try “All paid”.</EmptyState>}

      </Panel>
      <Suspense fallback={null}><Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={filtered.length} /></Suspense>
    </>
  );
}
