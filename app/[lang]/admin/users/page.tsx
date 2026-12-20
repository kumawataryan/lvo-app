import { Suspense } from "react";
import Link from "next/link";
import { Crown, Mail, UserPlus, Users } from "lucide-react";
import type { User } from "@supabase/supabase-js";

import { FilterBar, FilterPills, Pagination, SearchBox } from "@/components/admin/filter-bar";
import { Avatar, EmptyState, KpiTile, moneyText, PageHeader, Panel, shortDate, StateBadge } from "@/components/admin/widgets";
import { listGrantedAccess } from "@/lib/access/granted";
import { requireAdmin } from "@/lib/admin/access";
import { downloadsByUser, isActive, isPaid, listAllPurchases, paymentsMade, planName, recordedPaymentsByPurchase, type MoneyByCurrency, type PurchaseRow, type RecordedPayments } from "@/lib/admin/metrics";
import { listAllAuthUsers, teamRoleOf } from "@/lib/admin/users";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

import { AddUser } from "./add-user";

export const metadata = { title: "Users" };

const PAGE_SIZE = 30;
// Email, plan, downloads, renewals, total paid, last signed in, Email button. Shared by the heading and the rows.
const COLUMNS = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_90px_minmax(0,1fr)_minmax(0,1fr)_84px]";
const KINDS = [
  { value: "", label: "Everyone" },
  { value: "paying", label: "Paying" },
  { value: "free", label: "Free" },
  { value: "team", label: "Team" },
] as const;

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

const SORTS = [
  { value: "", label: "Newest" },
  { value: "downloads", label: "Most downloads" },
  { value: "renewals", label: "Most renewals" },
  { value: "active", label: "Recently active" },
] as const;

/** Each account with its current plan, team role, downloads and payments, plus the counts the filters show. */
function summarize(accounts: User[], purchases: PurchaseRow[], downloads: Map<string, number>, recorded: Map<string, RecordedPayments>) {
  // The plan each person is on right now (the newest one, if they somehow have two).
  const now = Date.now();
  const planByUser = new Map<string, PurchaseRow["plan_id"]>();
  for (const row of [...purchases].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (isActive(row, now)) planByUser.set(row.user_id, row.plan_id);
  }

  // Renewals and money paid, per person, across all their plans. Currencies are kept apart. Payments the webhooks
  // saved are exact; a plan paid before they were saved is worked out from its dates, and the larger count wins.
  const paid = new Map<string, { renewals: number; spent: MoneyByCurrency }>();
  for (const row of purchases) {
    if (!isPaid(row)) continue;
    const saved = recorded.get(row.id);
    const worked = paymentsMade(row);
    const payments = Math.max(worked, saved?.count ?? 0);
    const entry = paid.get(row.user_id) ?? { renewals: 0, spent: {} };
    entry.renewals += payments - 1;
    if (saved && saved.count >= worked) {
      for (const [currency, amount] of Object.entries(saved.paid)) entry.spent[currency] = (entry.spent[currency] ?? 0) + amount;
    } else {
      entry.spent[row.currency] = (entry.spent[row.currency] ?? 0) + row.amount * payments;
    }
    paid.set(row.user_id, entry);
  }

  const people = accounts
    .map((account) => ({
      id: account.id,
      email: account.email ?? account.phone ?? "No email",
      joined: account.created_at,
      lastSeen: account.last_sign_in_at ?? null,
      plan: planByUser.get(account.id) ?? null,
      role: teamRoleOf(account),
      downloads: downloads.get(account.id) ?? 0,
      renewals: paid.get(account.id)?.renewals ?? 0,
      spent: paid.get(account.id)?.spent ?? null,
    }))
    .sort((a, b) => b.joined.localeCompare(a.joined));

  const counts = {
    "": people.length,
    paying: people.filter((person) => person.plan).length,
    free: people.filter((person) => !person.plan).length,
    team: people.filter((person) => person.role).length,
  };
  const monthAgo = now - 30 * 86_400_000;
  const newThisMonth = people.filter((person) => new Date(person.joined).getTime() >= monthAgo).length;

  return { people, counts, newThisMonth };
}

/** People with full access given by hand that is still running (Subscriptions > Given free), and the day it ends. */
async function givenUntil() {
  const now = Date.now();
  return new Map((await listGrantedAccess()).filter((grant) => new Date(grant.until).getTime() > now).map((grant) => [grant.userId, grant.until]));
}

export default async function UsersPage({ searchParams }: PageProps<"/[lang]/admin/users">) {
  await requireAdmin();
  const params = await searchParams;
  const query = one(params.q).trim();
  const q = query.toLowerCase();
  const kind = one(params.kind);
  const sort = one(params.sort);
  const page = Math.max(1, Number(one(params.page)) || 1);

  const supabase = createSupabaseServiceRoleClient();
  const [accounts, purchases, downloads, recorded, given] = await Promise.all([listAllAuthUsers(), listAllPurchases(supabase), downloadsByUser(supabase), recordedPaymentsByPurchase(supabase), givenUntil()]);

  const { people, counts, newThisMonth } = summarize(accounts, purchases, downloads, recorded);

  const filtered = people.filter((person) => {
    if (q && !person.email.toLowerCase().includes(q)) return false;
    if (kind === "paying") return Boolean(person.plan);
    if (kind === "free") return !person.plan;
    if (kind === "team") return Boolean(person.role);
    return true;
  });
  // Newest first unless another order is picked; ties keep the newest first.
  const key = (person: (typeof people)[number]) =>
    sort === "downloads" ? person.downloads : sort === "renewals" ? person.renewals : sort === "active" ? new Date(person.lastSeen ?? 0).getTime() : 0;
  if (sort) filtered.sort((a, b) => key(b) - key(a));
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <PageHeader title="Users" description="Everyone with a Lovely account. Downloads count different crafts. Renewals and amounts come from each recorded payment; plans paid before payments were recorded are worked out from their dates." />

      <AddUser />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile tone="ink" icon={Users} label="Accounts" value={people.length} detail="All sign-ups" />
        <KpiTile tone="plain" icon={Crown} label="On a paid plan" value={counts.paying} detail={`${people.length ? Math.round((counts.paying / people.length) * 100) : 0}% of accounts`} />
        <KpiTile tone="plain" icon={UserPlus} label="Joined in 30 days" value={newThisMonth} detail="New accounts this month" />
      </div>

      <div className="mt-6">
        <Suspense fallback={null}>
          <FilterBar>
            <SearchBox value={query} placeholder="Search by email" />
            <FilterPills name="kind" value={kind} options={KINDS.map((option) => ({ ...option, count: counts[option.value] }))} />
            <FilterPills name="sort" value={sort} options={SORTS.map((option) => ({ ...option }))} />
          </FilterBar>
        </Suspense>
      </div>

      <Panel title="All users" description={`${filtered.length} ${filtered.length === 1 ? "person" : "people"} match`}>
        {shown.length ? (
          <div>
            <div className={`hidden gap-4 px-3 pb-2 text-xs font-semibold text-black/55 lg:grid ${COLUMNS}`}>
              <span>Email</span><span>Plan</span><span className="text-right">Downloads</span><span className="text-right">Renewals</span><span className="text-right">Total paid</span><span>Last signed in</span><span className="w-[84px]" />
            </div>
            <ul className="space-y-2">
              {shown.map((person) => (
                <li key={person.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg bg-white p-3 ${COLUMNS}`}>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar userId={person.id} size={36} />
                    <span className="min-w-0">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold">{person.email}</span>
                        {person.role ? <StateBadge state={person.role} /> : null}
                      </span>
                      <span className="block truncate text-[13px] text-black/55">Joined {shortDate.format(new Date(person.joined))}</span>
                      {/* Phones: the numbers under the email instead of in columns. */}
                      <span className="block truncate text-[13px] text-black/55 lg:hidden">
                        {person.downloads} {person.downloads === 1 ? "download" : "downloads"}{person.spent ? `, ${person.renewals} ${person.renewals === 1 ? "renewal" : "renewals"}, ${moneyText(person.spent)} paid` : ""}
                      </span>
                    </span>
                  </span>
                  <span className="text-right text-sm font-medium lg:text-left">{person.plan ? planName(person.plan) : given.has(person.id)
                      ? <Link href="/admin/subscriptions/given" title={`Full access given by hand, until ${shortDate.format(new Date(given.get(person.id)!))}`} className="underline-offset-2 hover:underline">Given free</Link>
                      : <Link href={`/admin/subscriptions/given?email=${encodeURIComponent(person.email)}`} title="Give them free access" className="text-black/45 underline-offset-2 hover:text-black hover:underline">Free</Link>}</span>
                  <span className={`hidden text-right text-sm tabular-nums lg:block ${person.downloads ? "font-semibold" : "text-black/45"}`}>{person.downloads}</span>
                  <span className={`hidden text-right text-sm tabular-nums lg:block ${person.renewals ? "font-semibold" : "text-black/45"}`}>{person.spent ? person.renewals : "—"}</span>
                  <span className="hidden text-right text-sm tabular-nums lg:block">{person.spent ? <Link href={`/admin/sales/payments?q=${encodeURIComponent(person.email)}`} className="underline-offset-2 hover:underline" title="See their payments">{moneyText(person.spent)}</Link> : <span className="text-black/45">—</span>}</span>
                  <span className="hidden text-sm text-black/55 lg:block">{person.lastSeen ? shortDate.format(new Date(person.lastSeen)) : "Never"}</span>
                  <Link href={`/admin/sales/email?user=${person.id}`} aria-label={`Email ${person.email}`} className="col-span-2 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#f2f2f2] text-[13px] font-semibold transition hover:bg-black/10 lg:col-span-1 lg:w-[84px]">
                    <Mail className="h-3.5 w-3.5" />Email
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : <EmptyState onPanel>{q ? `No account email contains “${query}”.` : "No one matches this filter."}</EmptyState>}
      </Panel>
      <Suspense fallback={null}><Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={filtered.length} /></Suspense>
    </>
  );
}
