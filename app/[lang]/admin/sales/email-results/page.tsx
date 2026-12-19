import { Suspense } from "react";
import { Mail, ShoppingBag, Wallet } from "lucide-react";

import { RangeTabs } from "@/components/admin/charts";
import { EmptyState, KpiTile, MoneyList, Notice, PageHeader, Panel, shortDate } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { loadEmailResults, RESULT_WINDOW_DAYS } from "@/lib/admin/email-results";
import { GROWTH_RANGES, parseGrowthRange } from "@/lib/admin/growth";

export const metadata = { title: "Email results" };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
const KIND_LABEL = { automatic: "Automatic", own: "Your automatic", broadcast: "Sent by hand" } as const;
const COLUMNS = "md:grid-cols-[minmax(0,2fr)_110px_90px_90px_80px_minmax(0,1fr)]";

export default async function EmailResultsPage({ searchParams }: PageProps<"/[lang]/admin/sales/email-results">) {
  await requireAdmin();
  const range = parseGrowthRange((await searchParams).range);
  const { rows, totals, recipientsReady, untrackedBroadcasts } = await loadEmailResults(range);

  return (
    <>
      <PageHeader
        title="Email results"
        description={`Which emails lead to sales: everyone who got an email in this period, and how many started a paid plan within ${RESULT_WINDOW_DAYS} days.`}
        actions={<Suspense fallback={null}><RangeTabs value={range} options={[...GROWTH_RANGES]} /></Suspense>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile tone="ink" icon={ShoppingBag} label="Bought after an email" value={totals.bought} detail={`${percent(totals.bought, totals.people)} of the ${totals.people} people emailed`} />
        <KpiTile tone="plain" icon={Wallet} label="Their first payments" value={<MoneyList money={totals.revenue} empty="₹0" />} detail={`Plans started within ${RESULT_WINDOW_DAYS} days of an email`} />
        <KpiTile tone="plain" icon={Mail} label="Different emails" value={rows.length} detail="Automatic emails and sends by hand" />
      </div>

      {!recipientsReady ? (
        <div className="mt-4"><Notice>Emails sent from Email customers need one database update to be counted: migration 202612170008.</Notice></div>
      ) : untrackedBroadcasts ? (
        <div className="mt-4"><Notice>{untrackedBroadcasts} {untrackedBroadcasts === 1 ? "send" : "sends"} from Email customers in this period {untrackedBroadcasts === 1 ? "isn't" : "aren't"} included: {untrackedBroadcasts === 1 ? "it" : "they"} went out before the list of who got each email was kept. Sends from now on are counted.</Notice></div>
      ) : null}

      <div className="mt-4">
        <Panel title="Each email" description={`Most sales first. Someone who bought after two emails counts for both. Invoices are left out.`}>
          {rows.length ? (
            <div>
              <div className={`hidden gap-4 px-3 pb-2 text-xs font-semibold text-black/55 md:grid ${COLUMNS}`}>
                <span>Email</span><span>Type</span><span className="text-right">Got it</span><span className="text-right">Bought</span><span className="text-right">Rate</span><span className="text-right">First payments</span>
              </div>
              <ul className="space-y-2">
                {rows.map((row) => (
                  <li key={row.key} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-white p-3 ${COLUMNS}`}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{row.name}</span>
                      <span className="block truncate text-xs text-black/55">
                        <span className="md:hidden">{KIND_LABEL[row.kind]}, {row.people} got it, {row.bought} bought{row.sentAt ? ", " : ""}</span>
                        {row.sentAt ? `sent ${shortDate.format(new Date(row.sentAt))}` : null}
                      </span>
                    </span>
                    <span className="hidden text-sm text-black/55 md:block">{KIND_LABEL[row.kind]}</span>
                    <span className="hidden text-right text-sm tabular-nums md:block">{row.people}</span>
                    <span className="hidden text-right text-sm font-semibold tabular-nums md:block">{row.bought}</span>
                    <span className="hidden text-right text-sm tabular-nums text-black/55 md:block">{percent(row.bought, row.people)}</span>
                    <span className="flex justify-end text-sm font-semibold tabular-nums"><MoneyList money={row.revenue} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <EmptyState onPanel>No emails went out in this period.</EmptyState>}
        </Panel>
      </div>
    </>
  );
}
