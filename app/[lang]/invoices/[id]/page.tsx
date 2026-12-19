import type { Metadata } from "next";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { BackButton } from "@/components/back-button";
import { PrintButton } from "@/components/print-button";
import { isTemplateAdmin } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { gatewayLabel, invoiceDateFor, invoiceMoney, invoiceNumber, invoicePeriod, SELLER } from "@/lib/invoices/format";
import { getInvoice } from "@/lib/invoices/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// A plain title: the invoice is looked up only after checking who is asking.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invoices");
  return { title: t("invoiceMetaTitle"), robots: { index: false } };
}

// When printing (or saving as PDF), only the invoice itself is printed: not the buttons, nor anything else on screen.
const PRINT_CSS = `@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  .invoice-sheet, .invoice-sheet * { visibility: visible !important; }
  .invoice-sheet { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; box-shadow: none !important; }
}`;

export default async function InvoicePage({ params }: PageProps<"/[lang]/invoices/[id]">) {
  const { id } = await params;
  const user = await getSessionUser(await createSupabaseAuthServerClient());
  if (!user) redirect(await localHref(`/login?next=${encodeURIComponent(`/invoices/${id}`)}`));
  const invoice = await getInvoice(id);
  // Someone else's invoice looks exactly like one that doesn't exist.
  if (!invoice || (invoice.user_id !== user.id && !isTemplateAdmin(user))) notFound();

  const number = invoiceNumber(invoice.number);
  const t = await getTranslations("invoices");
  const invoiceDate = invoiceDateFor(await getLocale());
  // The invoice's one line: what was bought, and the time it covers.
  const period = invoicePeriod(invoice);
  const range = period ? { start: invoiceDate.format(period.start), end: invoiceDate.format(period.end) } : null;
  const line = {
    title: t(`lineTitle.${invoice.plan_id}`),
    detail: !range ? t("lineLifetime") : invoice.payment_kind === "renewal" ? t("lineRenewal", range) : t("lineSubscription", range),
  };
  const amount = invoiceMoney(invoice.amount, invoice.currency);
  const label = "text-xs font-semibold text-black/45";

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <style>{PRINT_CSS}</style>
      <div className="mx-auto w-full max-w-3xl px-5 pb-12 pt-5">
        <div className="flex items-center justify-between gap-3">
          <BackButton label={t("backToInvoices")} href="/invoices" />
          <PrintButton />
        </div>

        <article className="invoice-sheet mt-6 rounded-2xl bg-white p-6 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <Image src="/lovely-logo.png" alt="Lovely" width={120} height={40} className="h-9 w-auto" priority />
              <p className="mt-5 text-sm font-semibold">{SELLER.name}</p>
              <p className="mt-1 text-sm leading-6 text-black/60">
                {t("ownedBy", { owner: SELLER.owner })}<br />
                {SELLER.place}<br />
                {SELLER.email} &middot; {SELLER.site}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <h1 className="text-3xl font-semibold tracking-tight">{t("heading")}</h1>
              <p className="mt-2 text-sm font-semibold tabular-nums">{number}</p>
              <span className="mt-3 inline-flex rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">{t("paid")}</span>
            </div>
          </header>

          <section className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div>
              <p className={label}>{t("billedTo")}</p>
              <p className="mt-1 break-words text-sm font-medium">{invoice.customer_email ?? t("customerFallback")}</p>
            </div>
            <div>
              <p className={label}>{t("invoiceDate")}</p>
              <p className="mt-1 text-sm font-medium">{invoiceDate.format(new Date(invoice.issued_at))}</p>
            </div>
            <div>
              <p className={label}>{t("paidOn")}</p>
              <p className="mt-1 text-sm font-medium">{invoiceDate.format(new Date(invoice.paid_at))}</p>
            </div>
          </section>

          <section className="mt-10">
            <div className={`flex justify-between gap-4 border-b border-black/10 pb-3 ${label}`}>
              <span>{t("description")}</span><span>{t("amount")}</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-black/10 py-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{line.title}</p>
                <p className="mt-1 text-sm text-black/60">{line.detail}</p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">{amount}</p>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-5">
              <p className="text-sm font-semibold">{t("totalPaid")}</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{amount}</p>
            </div>
            <p className="mt-1 text-right text-xs text-black/45">{invoice.currency}</p>
          </section>

          <section className="mt-10 rounded-xl bg-[#f6f6f6] p-4 text-sm leading-6 text-black/70">
            {t("paidInFull", { gateway: gatewayLabel(invoice.gateway), date: invoiceDate.format(new Date(invoice.paid_at)) })}
            {invoice.gateway_payment_id ? <> {t.rich("paymentReference", { id: invoice.gateway_payment_id, ref: (chunks) => <span className="break-all font-medium text-black">{chunks}</span> })}</> : null}
          </section>

          <footer className="mt-10 text-sm leading-6 text-black/55">
            {t("thanks", { email: SELLER.email })}
          </footer>
        </article>
      </div>
    </main>
  );
}
