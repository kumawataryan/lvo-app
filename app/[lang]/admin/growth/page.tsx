import { Suspense } from "react";
import { BadgeCheck, ShoppingCart, UserPlus, Wallet } from "lucide-react";

import { RangeTabs } from "@/components/admin/charts";
import { EmptyState, KpiTile, MoneyList, Notice, PageHeader, Panel, shortDate } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { GROWTH_RANGES, loadGrowth, parseGrowthRange } from "@/lib/admin/growth";

export const metadata = { title: "Growth" };

const number = new Intl.NumberFormat("en-IN");
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
const CHANNEL_COLUMNS = "md:grid-cols-[minmax(0,1.4fr)_90px_90px_90px_80px_minmax(0,1fr)]";

export default async function GrowthPage({ searchParams }: PageProps<"/[lang]/admin/growth">) {
  await requireAdmin();
  const range = parseGrowthRange((await searchParams).range);
  const data = await loadGrowth(range);
  const [signups, , , , checkout, paid] = data.steps;
  const top = Math.max(1, signups.count);
  const trackedSince = data.steps.find((step) => step.trackedSince)?.trackedSince;
  const revenue = data.channels.reduce<Record<string, number>>((money, row) => {
    for (const [currency, amount] of Object.entries(row.revenue)) money[currency] = (money[currency] ?? 0) + amount;
    return money;
  }, {});

  return (
    <>
      <PageHeader
        title="Growth"
        description="Everyone who signed up in this period: how far they got towards paying, and where they came from."
        actions={<Suspense fallback={null}><RangeTabs value={range} options={[...GROWTH_RANGES]} /></Suspense>}
      />

      {!data.trackingReady ? <div className="mb-4"><Notice>Sign-up sources and two funnel steps need one database update: migration 202612170008. Until then those parts stay empty.</Notice></div> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={UserPlus} label="Sign-ups" value={number.format(signups.count)} detail={`Last ${range === 365 ? "year" : `${range} days`}, team left out`} />
        <KpiTile tone="plain" icon={ShoppingCart} label="Started checkout" value={number.format(checkout.count)} detail={`${percent(checkout.count, signups.count)} of sign-ups`} />
        <KpiTile tone="plain" icon={BadgeCheck} label="Paid" value={number.format(paid.count)} detail={`${percent(paid.count, signups.count)} of sign-ups, ${percent(paid.count, checkout.count)} of checkouts`} />
        <KpiTile tone="plain" icon={Wallet} label="Paid so far" value={<MoneyList money={revenue} empty="₹0" />} detail="By these sign-ups, to date" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Funnel" description="How many of the sign-ups reached each step, at any time since">
          <ol className="space-y-2">
            {data.steps.map((step, index) => {
              const previous = index ? data.steps[index - 1].count : null;
              return (
                <li key={step.key} className="rounded-lg bg-white p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{step.label}</span>
                      <span className="block truncate text-xs text-black/55">
                        {step.detail}
                        {step.trackedSince !== undefined ? (step.trackedSince ? `, counted since ${shortDate.format(new Date(step.trackedSince))}` : ", counted from now on") : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="text-lg font-semibold tabular-nums">{number.format(step.count)}</span>
                      <span className="ml-2 text-xs font-semibold text-black/45">{percent(step.count, signups.count)}</span>
                    </span>
                  </div>
                  <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#f2f2f2]"><span className="block h-full rounded-full bg-brand" style={{ width: `${(step.count / top) * 100}%` }} /></span>
                  {previous && step.count < previous && !step.trackedSince ? <span className="mt-1.5 block text-[11px] text-black/45">{number.format(previous - step.count)} stopped before this step</span> : null}
                </li>
              );
            })}
          </ol>
          {trackedSince === null ? <p className="mt-3 text-xs text-black/45">&ldquo;Hit the free limit&rdquo; and &ldquo;Looked at the plans&rdquo; start counting once tracking is live, so for now they show fewer people than really got there.</p> : null}
        </Panel>

        <Panel className="xl:col-span-2" title="Your tagged links" description="Sign-ups from links with ?utm_campaign=…">
          {data.campaigns.length ? (
            <ul className="space-y-2">
              {data.campaigns.map((row) => (
                <li key={row.campaign} className="flex items-center justify-between gap-3 rounded-lg bg-white p-3">
                  <span className="min-w-0 truncate text-sm font-semibold">{row.campaign}</span>
                  <span className="shrink-0 text-sm tabular-nums"><span className="font-semibold">{row.signups}</span> <span className="text-black/45">signed up,</span> <span className="font-semibold">{row.paid}</span> <span className="text-black/45">paid</span></span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState onPanel>
              None yet. Add tags to the links you share, e.g. lovely.diy/?utm_source=instagram&amp;utm_medium=bio&amp;utm_campaign=diwali, and each one shows up here.
            </EmptyState>
          )}
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Where sign-ups came from" description={`The first site or link that brought each person. ${number.format(data.trackedSignups)} of ${number.format(signups.count)} sign-ups have a source: it is saved only for visitors who accept analytics cookies, from now on.`}>
          {data.channels.length ? (
            <div>
              <div className={`hidden gap-4 px-3 pb-2 text-xs font-semibold text-black/55 md:grid ${CHANNEL_COLUMNS}`}>
                <span>Channel</span><span className="text-right">Sign-ups</span><span className="text-right">Downloaded</span><span className="text-right">Paid</span><span className="text-right">Paid %</span><span className="text-right">Paid so far</span>
              </div>
              <ul className="space-y-2">
                {data.channels.map((row) => (
                  <li key={row.channel} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-white p-3 ${CHANNEL_COLUMNS}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{row.channel}</span>
                      <span className="block text-xs text-black/55 md:hidden">{row.signups} signed up, {row.downloaded} downloaded, {row.paid} paid</span>
                    </span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.signups}</span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.downloaded}</span>
                    <span className="hidden text-right text-sm font-semibold tabular-nums md:block">{row.paid}</span>
                    <span className="hidden text-right text-sm tabular-nums text-black/55 md:block">{percent(row.paid, row.signups)}</span>
                    <span className="flex justify-end text-sm font-semibold tabular-nums"><MoneyList money={row.revenue} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <EmptyState onPanel>No sign-ups in this period.</EmptyState>}
        </Panel>
      </div>
    </>
  );
}
