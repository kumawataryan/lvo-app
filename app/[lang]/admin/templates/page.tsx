import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Download, ExternalLink, ImageIcon, Pencil, Plus } from "lucide-react";

import { FilterBar, FilterPills, Pagination, SearchBox } from "@/components/admin/filter-bar";
import { CARD, EmptyState, PageHeader, shortDate, StateBadge } from "@/components/admin/widgets";
import { getAdminViewer } from "@/lib/admin/access";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { publicMediaUrl } from "@/lib/templates/repository";

export const metadata = { title: "Templates" };

const PAGE_SIZE = 30;
const STATUSES = ["published", "draft", "archived"] as const;
type Status = (typeof STATUSES)[number];

const SORTS = { updated: "updated_at", downloads: "download_count", title: "title" } as const;

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function AdminTemplatesPage({ searchParams }: PageProps<"/[lang]/admin/templates">) {
  const { user, isAdmin } = await getAdminViewer();
  const params = await searchParams;
  const status = (STATUSES as readonly string[]).includes(one(params.status)) ? (one(params.status) as Status) : "";
  const search = one(params.q).trim().slice(0, 80);
  const sort = one(params.sort) in SORTS ? (one(params.sort) as keyof typeof SORTS) : "updated";
  const page = Math.max(1, Number(one(params.page)) || 1);

  const supabase = createSupabaseServiceRoleClient();
  // Template editors see only the templates they created; admins see all.
  const owner = isAdmin ? null : user.id;
  // % and _ are wildcards in ilike: escape them so a search for "50%" means what it says.
  const pattern = `%${search.replace(/[\\%_]/g, (match) => `\\${match}`)}%`;

  let list = supabase
    .from("templates")
    .select("id, title, slug, status, thumbnail_path, download_count, updated_at", { count: "exact" });
  if (owner) list = list.eq("created_by", owner);
  if (status) list = list.eq("status", status);
  if (search) list = list.ilike("title", pattern);
  list = list.order(SORTS[sort], { ascending: sort === "title", nullsFirst: false }).order("id").range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const countFor = (value: Status | "") => {
    let query = supabase.from("templates").select("id", { count: "exact", head: true });
    if (owner) query = query.eq("created_by", owner);
    if (value) query = query.eq("status", value);
    if (search) query = query.ilike("title", pattern);
    return query.then(({ count }) => count ?? 0);
  };

  const [{ data: rows, count, error }, all, ...byStatus] = await Promise.all([list, countFor(""), ...STATUSES.map(countFor)]);
  if (error) throw new Error(`Unable to load templates: ${error.message}`);
  const total = count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const counts = Object.fromEntries(STATUSES.map((key, index) => [key, byStatus[index]])) as Record<Status, number>;

  return (
    <>
      <PageHeader
        title="Templates"
        description={isAdmin ? "Every craft on Lovely. Open one to edit its details, files and pictures." : "The templates you've added."}
        actions={<Link href="/admin/templates/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-black px-4 text-sm font-semibold text-white transition active:scale-95"><Plus className="h-4 w-4" />Add template</Link>}
      />

      <Suspense fallback={null}>
        <FilterBar>
          <SearchBox value={search} placeholder="Search by title" />
          <FilterPills name="status" value={status} options={[{ value: "", label: "All", count: all }, ...STATUSES.map((key) => ({ value: key, label: key.charAt(0).toUpperCase() + key.slice(1), count: counts[key] }))]} />
          <FilterPills name="sort" value={sort === "updated" ? "" : sort} options={[{ value: "", label: "Recently edited" }, { value: "downloads", label: "Most downloaded" }, { value: "title", label: "A to Z" }]} />
        </FilterBar>
      </Suspense>

      {rows?.length ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {rows.map((row) => {
            const thumbnail = publicMediaUrl(row.thumbnail_path);
            const rowStatus = row.status as Status;
            return (
              <li key={row.id} className={`group relative flex flex-col overflow-hidden ${CARD} transition active:scale-[0.98]`}>
                <Link href={`/admin/templates/${row.id}/edit`} className="absolute inset-0 z-10 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand" aria-label={`Edit ${row.title}`} />
                <div className="relative aspect-[4/3] bg-white">
                  {thumbnail ? <Image src={thumbnail} alt="" fill sizes="(min-width: 1280px) 20vw, (min-width: 640px) 33vw, 50vw" className="object-cover transition duration-300 " /> : <ImageIcon className="absolute inset-0 m-auto size-8 text-black/20" />}
                  <span className="absolute left-2.5 top-2.5"><StateBadge state={rowStatus} /></span>
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug">{row.title}</p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-black/55">
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums text-foreground"><Download className="size-3.5" />{row.download_count ?? 0}</span>
                    <span>{shortDate.format(new Date(row.updated_at))}</span>
                  </div>
                </div>
                <div className="absolute right-2.5 top-2.5 z-20 flex gap-1.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                  {rowStatus === "published" ? (
                    <Link href={`/t/${row.slug}`} target="_blank" aria-label={`View ${row.title} on the site`} className="flex size-8 items-center justify-center rounded-md bg-white text-black transition active:scale-95"><ExternalLink className="size-4" /></Link>
                  ) : null}
                  <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-md bg-black text-white"><Pencil className="size-3.5" /></span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <EmptyState action={!search && !status ? <Link href="/admin/templates/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-black px-4 text-sm font-semibold text-white"><Plus className="size-4" />Add your first template</Link> : undefined}>{search || status ? "No templates match these filters." : "No templates yet."}</EmptyState>}

      <Suspense fallback={null}><Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={total} /></Suspense>
    </>
  );
}
