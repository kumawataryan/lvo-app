import { Suspense } from "react";
import { Hash, Search, SearchX } from "lucide-react";

import { RangeTabs } from "@/components/admin/charts";
import { EmptyState, KpiTile, Notice, PageHeader, Panel } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { parseRange } from "@/lib/admin/metrics";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const metadata = { title: "Search insights" };

type Row = { term: string; searches: number; no_results: number; waiting: number };

export default async function SearchInsightsPage({ searchParams }: PageProps<"/[lang]/admin/searches">) {
  await requireAdmin();
  const range = parseRange((await searchParams).range);
  const { data, error } = await createSupabaseServiceRoleClient().rpc("search_term_summary", { p_days: range });
  // PGRST202: the function doesn't exist yet.
  if (error && error.code !== "PGRST202") throw new Error(`Unable to load searches: ${error.message}`);
  const rows = (data ?? []) as Row[];
  const total = rows.reduce((sum, row) => sum + row.searches, 0);
  const missing = rows.filter((row) => row.no_results > 0).sort((a, b) => b.no_results - a.no_results);
  const max = Math.max(1, ...rows.map((row) => row.searches));

  return (
    <>
      <PageHeader
        title="Search insights"
        description="What families look for on Lovely. Searches that found nothing are your best ideas for what to make next."
        actions={<Suspense fallback={null}><RangeTabs value={range} /></Suspense>}
      />
      {error ? <Notice>Search tracking isn&apos;t set up yet. Apply the search_alerts migration, then reload.</Notice> : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <KpiTile tone="plain" icon={Search} label="Searches" value={total} detail={`In the last ${range} days`} />
            <KpiTile tone="plain" icon={Hash} label="Different words" value={rows.length} detail="Unique search terms" />
            <KpiTile tone="plain" icon={SearchX} label="Found nothing" value={missing.length} detail={missing[0] ? `Most wanted: “${missing[0].term}”` : "Every search found a craft"} />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Panel className="xl:col-span-2" title="Top searches" description="Most searched first">
              {rows.length ? (
                <ul className="space-y-1.5">
                  {rows.map((row) => (
                    <li key={row.term} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-xl bg-white px-4 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
                      <span className="truncate text-sm font-semibold">{row.term}</span>
                      <span className="hidden h-2 overflow-hidden rounded-full bg-black/[0.06] md:block"><span className="block h-full rounded-full bg-brand" style={{ width: `${(row.searches / max) * 100}%` }} /></span>
                      <span className="flex items-center gap-2 text-sm tabular-nums">
                        <span className="font-semibold">{row.searches}</span>
                        {row.no_results ? <span className="rounded-md bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">{row.no_results} found nothing</span> : null}
                        {SEARCH_ALERTS_ENABLED && row.waiting ? <span className="rounded-md bg-[#f2f2f2] px-2 py-0.5 text-xs font-semibold">{row.waiting} waiting</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState onPanel>No searches yet.</EmptyState>}
            </Panel>
            <Panel title="Make next" description="Searched for, but nothing found">
              {missing.length ? (
                <ol className="space-y-2">
                  {missing.slice(0, 12).map((row, index) => (
                    <li key={row.term} className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-black text-[11px] font-semibold text-white">{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.term}</span>
                      <span className="text-sm font-semibold tabular-nums">{row.no_results}</span>
                    </li>
                  ))}
                </ol>
              ) : <EmptyState onPanel>Every search found something.</EmptyState>}
            </Panel>
          </div>
        </>
      )}
    </>
  );
}
