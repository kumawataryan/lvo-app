import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Download, FileText, ImageIcon, Printer, Users } from "lucide-react";

import { DownloadsChart, RangeTabs } from "@/components/admin/charts";
import { Pagination } from "@/components/admin/filter-bar";
import { Avatar, change, EmptyState, KpiTile, Notice, PageHeader, Panel } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { loadDownloadActivity, type Craft, type Standing } from "@/lib/admin/downloads";
import { parseRange, planName } from "@/lib/admin/metrics";

export const metadata = { title: "Downloads" };

const number = new Intl.NumberFormat("en-IN");
const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function StandingTag({ standing }: { standing: Standing }) {
  if (standing.kind === "plan") return <span className="inline-flex rounded-md bg-black px-2 py-0.5 text-[11px] font-semibold text-white">{planName(standing.plan)}</span>;
  if (standing.kind === "trial") return <span className="inline-flex rounded-md bg-brand/15 px-2 py-0.5 text-[11px] font-semibold text-brand">Trial</span>;
  return <span className="inline-flex rounded-md bg-[#f2f2f2] px-2 py-0.5 text-[11px] font-semibold text-black/60">Free</span>;
}

function Thumb({ craft, size = "size-11" }: { craft: Craft; size?: string }) {
  return (
    <span className={`relative shrink-0 overflow-hidden rounded-lg bg-[#f2f2f2] ${size}`}>
      {craft.thumbnailUrl ? <Image src={craft.thumbnailUrl} alt="" fill sizes="56px" className="object-cover" /> : <ImageIcon className="absolute inset-0 m-auto size-5 text-black/20" />}
    </span>
  );
}

function CraftName({ craft }: { craft: Craft }) {
  return craft.slug ? <Link href={`/t/${craft.slug}`} className="truncate hover:underline">{craft.title}</Link> : <span className="truncate">{craft.title}</span>;
}

export default async function DownloadsPage({ searchParams }: PageProps<"/[lang]/admin/downloads">) {
  await requireAdmin();
  const params = await searchParams;
  const range = parseRange(params.range);
  const page = Math.max(1, Number(one(params.page)) || 1);
  const data = await loadDownloadActivity(range, page);
  const { totals } = data;
  const pageCount = Math.max(1, Math.ceil(data.feedTotal / data.feedPageSize));
  const letterShare = totals.events ? Math.round((totals.letter / totals.events) * 100) : 0;
  const topMax = Math.max(1, ...data.topCrafts.map((craft) => craft.downloads + craft.prints));

  return (
    <>
      <PageHeader
        title="Downloads"
        description="What people take from Lovely, and who. Every download and print counts in the totals."
        actions={<Suspense fallback={null}><RangeTabs value={range} /></Suspense>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={Download} label="Downloads" value={number.format(totals.downloads)} delta={change(totals.downloads, totals.previousDownloads)} detail={`Last ${range} days`} />
        <KpiTile tone="plain" icon={Printer} label="Prints" value={number.format(totals.prints)} delta={change(totals.prints, totals.previousPrints)} detail="Printed straight from the site" />
        <KpiTile tone="plain" icon={Users} label="People" value={number.format(totals.people)} detail={totals.people ? `${totals.payingPeople} of them on a paid plan` : "Nobody got a new craft"} />
        <KpiTile tone="plain" icon={FileText} label="Paper size" value={totals.events ? `${100 - letterShare}% A4` : "—"} detail={totals.events ? `${letterShare}% US Letter` : "No downloads in this period"} />
      </div>

      {data.capped ? <div className="mt-4"><Notice>This period has more downloads than the page reads at once, so the chart and craft ranking cover the most recent 50,000.</Notice></div> : null}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Every day" description="Downloads and prints, per day">
          {totals.events ? <DownloadsChart data={data.series} /> : <EmptyState onPanel>No downloads in the last {range} days.</EmptyState>}
        </Panel>
        <Panel title="Most active" description="Most new crafts in this period">
          {data.topPeople.length ? (
            <ul className="space-y-2">
              {data.topPeople.map((person) => (
                <li key={person.userId}>
                  <Link href={`/admin/users?q=${encodeURIComponent(person.email ?? "")}`} className="flex items-center gap-3 rounded-lg bg-white p-3 transition active:scale-[0.98]">
                    <Avatar userId={person.userId} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{person.email ?? "Deleted account"}</span>
                      <span className="mt-1 block"><StandingTag standing={person.standing} /></span>
                    </span>
                    <span className="shrink-0 text-right text-base font-semibold tabular-nums">{person.crafts}<span className="block text-[11px] font-medium text-black/45">{person.crafts === 1 ? "craft" : "crafts"}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState onPanel>Nobody signed in downloaded a new craft.</EmptyState>}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3" title="Latest downloads" description="Each person's first time getting a craft, newest first">
          {data.feed.length ? (
            <>
              <ul className="space-y-2">
                {data.feed.map((row) => (
                  <li key={`${row.user_id}:${row.template_id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg bg-white p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar userId={row.user_id} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{row.email ?? "Deleted account"}</span>
                        <span className="mt-1 block"><StandingTag standing={row.standing} /></span>
                      </span>
                    </span>
                    <span className="col-span-2 row-start-2 flex min-w-0 items-center gap-3 text-sm font-medium md:col-span-1 md:row-start-auto">
                      <Thumb craft={row.craft} size="size-9" />
                      <CraftName craft={row.craft} />
                    </span>
                    <span className="col-start-2 row-start-1 text-right text-[13px] tabular-nums text-black/55 md:col-start-auto md:row-start-auto">{when.format(new Date(row.created_at))}</span>
                  </li>
                ))}
              </ul>
              <Suspense fallback={null}><Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={data.feedTotal} /></Suspense>
            </>
          ) : <EmptyState onPanel>No one signed in got a new craft in the last {range} days.</EmptyState>}
        </Panel>

        <Panel className="xl:col-span-2" title="Top crafts" description={`Downloads and prints, last ${range} days`}>
          {data.topCrafts.length ? (
            <ol className="space-y-2">
              {data.topCrafts.map((craft) => (
                <li key={craft.id} className="flex items-center gap-3 rounded-lg bg-white p-3">
                  <Thumb craft={craft} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3 text-sm font-semibold">
                      <CraftName craft={craft} />
                      <span className="shrink-0 tabular-nums">{number.format(craft.downloads + craft.prints)}</span>
                    </span>
                    <span className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[#f2f2f2]">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${(craft.downloads / topMax) * 100}%` }} />
                      {craft.prints ? <span className="block h-full rounded-full bg-black" style={{ width: `${(craft.prints / topMax) * 100}%` }} /> : null}
                    </span>
                    <span className="mt-1.5 block text-xs text-black/55">{number.format(craft.downloads)} downloaded, {number.format(craft.prints)} printed</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : <EmptyState onPanel>No downloads in the last {range} days.</EmptyState>}
        </Panel>
      </div>
    </>
  );
}
