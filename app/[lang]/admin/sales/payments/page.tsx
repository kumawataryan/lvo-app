import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, Download, ExternalLink, FileText, Receipt, RefreshCw, Wallet } from "lucide-react";

import { FilterBar, FilterPills, Pagination, SearchBox } from "@/components/admin/filter-bar";
import { GatewayLabel } from "@/components/admin/gateway";
import { Avatar, EmptyState, KpiTile, MoneyList, Notice, PageHeader, Panel, shortDate } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { gatewayName, planName } from "@/lib/admin/metrics";
import { invoiceNumber } from "@/lib/invoices/format";
import { invoicesBySource } from "@/lib/invoices/server";
import { SendInvoiceButton } from "./send-invoice-button";
import { filterPayments, gatewayLink, KIND_LABELS, loadPayments, totals, type PaymentKind } from "@/lib/admin/payments";

export const metadata = { title: "Payments" };

const PAGE_SIZE = 30;
const KINDS: PaymentKind[] = ["first", "renewal", "one_time"];
const KIND_STYLE: Record<PaymentKind, string> = { first: "bg-black text-white", renewal: "bg-brand text-white", one_time: "bg-[#f2f2f2] text-black" };
const COLUMNS = "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_110px_110px_250px]";
const INVOICE_ERRORS: Record<string, string> = {
  not_ready: "Invoices need one database update first: migration 202612170006.",
  not_found: "That payment wasn't found, so no invoice was made.",
  failed: "The invoice couldn't be made. Try again.",
};

const exactMoney = new Map<string, Intl.NumberFormat>();
/** The amount charged, with paise or cents when there are any. */
function money(amount: number, currency: string) {
  let format = exactMoney.get(currency);
  if (!format) {
    format = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 });
    exactMoney.set(currency, format);
  }
  return format.format(amount / 100);
}

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** This month and the five before it, as "YYYY-MM", for the month filter. */
function recentMonths(now: Date) {
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - index, 1));
    return { value: date.toISOString().slice(0, 7), label: date.toLocaleDateString("en-GB", { month: "short", year: index ? "2-digit" : undefined, timeZone: "UTC" }) };
  });
}

export default async function PaymentsPage({ searchParams }: PageProps<"/[lang]/admin/sales/payments">) {
  await requireAdmin();
  const params = await searchParams;
  const filters = { month: one(params.month), gateway: one(params.gateway), kind: one(params.kind), q: one(params.q).trim() };
  const page = Math.max(1, Number(one(params.page)) || 1);

  const [{ payments, failing, recordingSince }, invoices] = await Promise.all([loadPayments(), invoicesBySource()]);
  const invoiceError = INVOICE_ERRORS[one(params.invoice)];
  const filtered = filterPayments(payments, filters);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const shown = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const gateways = [...new Set(payments.map((row) => row.gateway))].sort();
  const renewals = filtered.filter((row) => row.kind === "renewal").length;
  const exportQuery = new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();

  return (
    <>
      <PageHeader
        title="Payments"
        description="Every charge across Razorpay and PayPal. Open a payment in its gateway to refund it."
        actions={
          <a href={`/api/admin/payments/export${exportQuery ? `?${exportQuery}` : ""}`} className="inline-flex h-11 items-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.98]">
            <Download className="h-4 w-4" />Download CSV
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile tone="ink" icon={Wallet} label="Collected" value={<MoneyList money={totals(filtered)} empty={money(0, "INR")} />} detail={filters.month ? "In the month picked" : "All time, matching the filters"} />
        <KpiTile tone="plain" icon={Receipt} label="Payments" value={filtered.length} detail="Matching the filters" />
        <KpiTile tone="plain" icon={RefreshCw} label="Renewals" value={renewals} detail={recordingSince ? `Recorded since ${shortDate.format(new Date(recordingSince))}` : "Recorded from now on"} />
        <KpiTile tone="plain" icon={AlertTriangle} label="Payment failing now" value={failing} detail={failing ? "Email them from Payment failed" : "No plans stuck on a failed payment"} href={failing ? "/admin/sales/email?to=payment_failed" : undefined} />
      </div>

      {invoiceError || !invoices.ready ? (
        <div className="mt-6">
          <Notice>{invoiceError ?? "Invoices need one database update first: migration 202612170006. Until then they can't be made or sent."}</Notice>
        </div>
      ) : null}

      <div className="mt-6">
        <Notice>
          Each renewal is recorded from the payment webhooks{recordingSince ? ` since ${shortDate.format(new Date(recordingSince))}` : " from now on"}. Plans paid before that show only their first payment, taken from the plan; their earlier renewals weren&apos;t recorded.
        </Notice>
      </div>

      <div className="mt-6">
        <Suspense fallback={null}>
          <FilterBar>
            <SearchBox value={filters.q} placeholder="Search by email" />
            <FilterPills name="month" value={filters.month} options={[{ value: "", label: "All time" }, ...recentMonths(new Date())]} />
            <FilterPills name="kind" value={filters.kind} options={[{ value: "", label: "Every kind" }, ...KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))]} />
            {gateways.length > 1 ? <FilterPills name="gateway" value={filters.gateway} options={[{ value: "", label: "Any gateway" }, ...gateways.map((gateway) => ({ value: gateway, label: <GatewayLabel gateway={gateway} /> }))]} /> : null}
          </FilterBar>
        </Suspense>
      </div>

      <Panel title="All payments" description={`${filtered.length} ${filtered.length === 1 ? "payment" : "payments"} match`}>
        {shown.length ? (
          <div>
            <div className={`hidden gap-4 px-3 pb-2 text-xs font-semibold text-black/55 lg:grid ${COLUMNS}`}>
              <span>Customer</span><span>Plan</span><span>Kind</span><span>Date</span><span className="text-right">Amount</span><span className="text-right">Invoice</span>
            </div>
            <ul className="space-y-2">
              {shown.map((row) => {
                const link = gatewayLink(row);
                const source = row.source === "plan" ? `plan:${row.purchaseId}` : `payment:${row.id}`;
                const invoice = invoices.map.get(source);
                return (
                  <li key={row.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-white p-3 ${COLUMNS}`}>
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar userId={row.userId} size={36} />
                      <span className="min-w-0">
                        <Link href={`/admin/sales/payments?q=${encodeURIComponent(row.email ?? row.userId)}`} className="block truncate text-sm font-semibold hover:underline">{row.email ?? "Deleted account"}</Link>
                        <span className="block truncate text-[13px] text-black/55 lg:hidden">{planName(row.planId)}, {KIND_LABELS[row.kind].toLowerCase()}, {shortDate.format(new Date(row.paidAt))}</span>
                      </span>
                    </span>
                    <span className="hidden text-sm font-medium lg:block">{planName(row.planId)}<span className="mt-0.5 block text-xs text-black/55"><GatewayLabel gateway={row.gateway} iconClassName="h-3.5 w-3.5" /></span></span>
                    <span className="hidden lg:block"><span className={`inline-flex rounded-md px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${KIND_STYLE[row.kind]}`}>{KIND_LABELS[row.kind]}</span></span>
                    <span className="hidden text-sm text-black/55 lg:block">{shortDate.format(new Date(row.paidAt))}</span>
                    <span className="text-right">
                      <span className="block text-base font-semibold tabular-nums">{money(row.amount, row.currency)}</span>
                      {row.source === "plan" ? <span className="block text-[11px] text-black/45">From plan record</span> : null}
                    </span>
                    <span className="col-span-2 mt-2 flex items-center justify-end gap-1.5 border-t border-black/5 pt-2 lg:col-span-1 lg:mt-0 lg:border-0 lg:pt-0">
                      <span className="mr-auto min-w-0 text-[11px] leading-tight text-black/45 lg:mr-1 lg:text-right">
                        {invoice ? <span className="block font-semibold text-black/70">{invoiceNumber(invoice.number)}</span> : null}
                        {invoice?.sent_at ? `Sent ${shortDate.format(new Date(invoice.sent_at))}` : "Not sent"}
                      </span>
                      {invoices.ready ? (
                        <>
                          <a href={`/api/admin/invoices/open?source=${source}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#f2f2f2] px-2.5 text-xs font-semibold transition hover:bg-black/10 active:scale-95">
                            <FileText className="h-3.5 w-3.5" />View
                          </a>
                          <SendInvoiceButton source={source} email={row.email} sentBefore={Boolean(invoice?.sent_at)} />
                        </>
                      ) : null}
                      {link ? (
                        <a href={link} target="_blank" rel="noreferrer" aria-label={`Open in ${gatewayName(row.gateway)}`} title={`Open in ${gatewayName(row.gateway)}`} className="flex size-8 items-center justify-center rounded-md text-black/45 transition hover:bg-black/5 hover:text-black">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : <EmptyState onPanel>{filters.q ? `No payments from an email containing “${filters.q}”.` : "No payments match these filters."}</EmptyState>}
      </Panel>
      <Suspense fallback={null}><Pagination page={Math.min(page, pageCount)} pageCount={pageCount} total={filtered.length} /></Suspense>
    </>
  );
}
