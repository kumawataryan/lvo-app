import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Crown, Download, FilePen, ImageIcon, TimerOff, UserPlus, Wallet } from "lucide-react";

import { PlanDonut, RangeTabs, TrendPanel } from "@/components/admin/charts";
import { GatewayLabel } from "@/components/admin/gateway";
import { InstagramGlyph } from "@/components/instagram-glyph";
import { Avatar, change, EmptyState, formatMoney, KpiTile, MoneyList, moneyText, Notice, PageHeader, Panel, PanelLink, shortDate, StateBadge, TaskCard } from "@/components/admin/widgets";
import { planName, type Overview } from "@/lib/admin/metrics";

const number = new Intl.NumberFormat("en-IN");

export function OverviewView({ data, range }: { data: Overview; range: number }) {
  const revenueTotal = Object.values(data.revenue).reduce((sum, value) => sum + value, 0);
  const previousTotal = Object.values(data.revenuePrevious).reduce((sum, value) => sum + value, 0);
  // Only comparable when both periods are in a single currency each and it's the same one.
  const sameCurrency = Object.keys(data.revenue).length <= 1 && Object.keys(data.revenuePrevious).length <= 1 && Object.keys(data.revenue)[0] === Object.keys(data.revenuePrevious)[0];
  const subscribersTotal = data.activePaid + (data.trialsActive ?? 0) + (data.instagramActive ?? 0);
  const salesTrend = data.series.map((point) => point.monthly + point.yearly + point.lifetime);

  return (
    <>
      <PageHeader
        title="Overview"
        description={`How Lovely did over the last ${range} days, and what needs the team today.`}
        actions={<Suspense fallback={null}><RangeTabs value={range} /></Suspense>}
      />

      <h2 className="sr-only">Needs you</h2>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <TaskCard urgent href="/admin/subscriptions/instagram" icon={InstagramGlyph} count={data.instagramPending ?? 0} title="Instagram requests" detail={data.instagramPending ? "Check their badge and approve" : "All caught up"} />
        <TaskCard href="/admin/templates?status=draft" icon={FilePen} count={data.drafts ?? 0} title="Drafts" detail="Finish and publish them" />
        <TaskCard href="/admin/subscriptions?state=cancelling" icon={TimerOff} count={data.cancelling} title="Cancelling" detail="Plans that won't renew" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={Wallet} label="Revenue" href="/admin/subscriptions" value={<MoneyList money={data.revenue} empty={formatMoney(0, "INR")} />} delta={sameCurrency ? change(revenueTotal, previousTotal) : null} detail={`${data.sales} new ${data.sales === 1 ? "sale" : "sales"}, ${moneyText(data.mrr, formatMoney(0, "INR"))} a month recurring`} trend={salesTrend} />
        <KpiTile tone="plain" icon={Crown} label="Subscribers" href="/admin/subscriptions" value={number.format(subscribersTotal)} detail={`${data.activePaid} paid, ${data.trialsActive ?? 0} on trial, ${data.instagramActive ?? 0} via Instagram`} />
        <KpiTile tone="plain" icon={Download} label="Downloads" value={number.format((data.downloads ?? 0) + (data.prints ?? 0))} detail={data.prints !== null ? `${number.format(data.prints)} of them printed` : undefined} trend={data.series.map((point) => point.downloads + point.prints)} />
        <KpiTile tone="plain" icon={UserPlus} label="New users" value={number.format(data.usersNew ?? 0)} delta={change(data.usersNew ?? 0, data.usersPrevious ?? 0)} detail={`${number.format(data.usersTotal ?? 0)} accounts in total`} trend={data.series.map((point) => point.signups)} />
      </div>

      {!data.activityReady ? <div className="mt-4"><Notice>Daily charts need one database update: apply supabase/migrations/202612170001_admin_dashboard.sql, then reload.</Notice></div> : null}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Trends" description="Pick what to see, per day">
          <TrendPanel data={data.series} range={range} />
        </Panel>
        <Panel title="Plan mix" description="Paid plans active right now" action={<PanelLink href="/admin/subscriptions">Details</PanelLink>}>
          <PlanDonut counts={data.activeByPlan} />
          {Object.keys(data.activeByGateway).length ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {Object.entries(data.activeByGateway).map(([gateway, count]) => (
                <span key={gateway} className="inline-flex h-8 items-center gap-2 rounded-md bg-white px-3 text-xs font-medium"><GatewayLabel gateway={gateway} /><span className="font-semibold tabular-nums">{count}</span></span>
              ))}
            </div>
          ) : null}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Recent sales" description="The latest paid plans" action={<PanelLink href="/admin/subscriptions">All sales</PanelLink>}>
          {data.recent.length ? (
            <ul className="space-y-2">
              {data.recent.map((row) => (
                <li key={row.id} className="flex items-center gap-3 rounded-lg bg-white p-3">
                  <Avatar userId={row.user_id} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{row.email ?? "Unknown customer"}</span>
                    <span className="mt-0.5 block truncate text-[13px] text-black/55">{planName(row.plan_id)} plan, {shortDate.format(new Date(row.created_at))}</span>
                  </span>
                  <span className="hidden sm:block"><StateBadge state={row.state} /></span>
                  <span className="w-[84px] shrink-0 text-right text-base font-semibold tabular-nums">{formatMoney(row.amount, row.currency)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState onPanel>No sales yet. They appear here as soon as someone pays.</EmptyState>}
        </Panel>

        <Panel className="xl:col-span-2" title="Top crafts" description={`Most downloaded, last ${range} days`} action={<PanelLink href="/admin/templates?sort=downloads">All</PanelLink>}>
          {data.topTemplates.length ? (
            <ol className="space-y-2">
              {data.topTemplates.slice(0, 6).map((template, index) => {
                const max = data.topTemplates[0].downloads || 1;
                const inner = (
                  <>
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#f2f2f2]">
                      {template.thumbnailUrl ? <Image src={template.thumbnailUrl} alt="" fill sizes="64px" className="object-cover" /> : <ImageIcon className="absolute inset-0 m-auto size-5 text-black/20" />}
                      <span className="absolute left-1 top-1 flex size-5 items-center justify-center rounded-md bg-black text-[10px] font-semibold text-white">{index + 1}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-semibold">{template.title}</span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums">{number.format(template.downloads)}</span>
                      </span>
                      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#f2f2f2]"><span className="block h-full rounded-full bg-brand" style={{ width: `${(template.downloads / max) * 100}%` }} /></span>
                    </span>
                  </>
                );
                return (
                  <li key={template.id}>
                    {template.slug ? <Link href={`/t/${template.slug}`} className="flex items-center gap-3 rounded-lg bg-white p-3 transition active:scale-[0.98]">{inner}</Link> : <div className="flex items-center gap-3 rounded-lg bg-white p-3">{inner}</div>}
                  </li>
                );
              })}
            </ol>
          ) : <EmptyState onPanel>No downloads in this period yet.</EmptyState>}
        </Panel>
      </div>
    </>
  );
}
