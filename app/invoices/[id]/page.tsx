import Image from "next/image";
import { notFound, redirect } from "next/navigation";

import { BackButton } from "@/components/back-button";
import { PrintButton } from "@/components/print-button";
import { isTemplateAdmin } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { gatewayLabel, invoiceDate, invoiceLine, invoiceMoney, invoiceNumber, SELLER } from "@/lib/invoices/format";
import { getInvoice } from "@/lib/invoices/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// A plain title: the invoice is looked up only after checking who is asking.
export const metadata = { title: "Invoice", robots: { index: false } };

// When printing (or saving as PDF), only the invoice itself is printed: not the buttons, nor anything else on screen.
const PRINT_CSS = `@media print {
  @page { size: A4; margin: 14mm; }
  body * { visibility: hidden !important; }
  .invoice-sheet, .invoice-sheet * { visibility: visible !important; }
  .invoice-sheet { position: absolute; left: 0; top: 0; width: 100%; padding: 0 !important; box-shadow: none !important; }
}`;

export default async function InvoicePage({ params }: PageProps<"/invoices/[id]">) {
  const { id } = await params;
  const user = await getSessionUser(await createSupabaseAuthServerClient());
  if (!user) redirect(`/login?next=${encodeURIComponent(`/invoices/${id}`)}`);
  const invoice = await getInvoice(id);
  // Someone else's invoice looks exactly like one that doesn't exist.
  if (!invoice || (invoice.user_id !== user.id && !isTemplateAdmin(user))) notFound();

  const number = invoiceNumber(invoice.number);
  const line = invoiceLine(invoice);
  const amount = invoiceMoney(invoice.amount, invoice.currency);
  const label = "text-xs font-semibold text-black/45";

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <style>{PRINT_CSS}</style>
      <div className="mx-auto w-full max-w-3xl px-5 pb-12 pt-5">
        <div className="flex items-center justify-between gap-3">
          <BackButton label="Back to invoices" href="/invoices" />
          <PrintButton />
        </div>

        <article className="invoice-sheet mt-6 rounded-2xl bg-white p-6 sm:p-10">
          <header className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <Image src="/lovely-logo.png" alt="Lovely" width={120} height={40} className="h-9 w-auto" priority />
              <p className="mt-5 text-sm font-semibold">{SELLER.name}</p>
              <p className="mt-1 text-sm leading-6 text-black/60">
                Owned by {SELLER.owner}<br />
                {SELLER.place}<br />
                {SELLER.email} &middot; {SELLER.site}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <h1 className="text-3xl font-semibold tracking-tight">Invoice</h1>
              <p className="mt-2 text-sm font-semibold tabular-nums">{number}</p>
              <span className="mt-3 inline-flex rounded-md bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">Paid</span>
            </div>
          </header>

          <section className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div>
              <p className={label}>Billed to</p>
              <p className="mt-1 break-words text-sm font-medium">{invoice.customer_email ?? "Lovely customer"}</p>
            </div>
            <div>
              <p className={label}>Invoice date</p>
              <p className="mt-1 text-sm font-medium">{invoiceDate.format(new Date(invoice.issued_at))}</p>
            </div>
            <div>
              <p className={label}>Paid on</p>
              <p className="mt-1 text-sm font-medium">{invoiceDate.format(new Date(invoice.paid_at))}</p>
            </div>
          </section>

          <section className="mt-10">
            <div className={`flex justify-between gap-4 border-b border-black/10 pb-3 ${label}`}>
              <span>Description</span><span>Amount</span>
            </div>
            <div className="flex justify-between gap-4 border-b border-black/10 py-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold">{line.title}</p>
                <p className="mt-1 text-sm text-black/60">{line.detail}</p>
              </div>
              <p className="shrink-0 text-sm font-semibold tabular-nums">{amount}</p>
            </div>
            <div className="flex items-baseline justify-between gap-4 pt-5">
              <p className="text-sm font-semibold">Total paid</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums">{amount}</p>
            </div>
            <p className="mt-1 text-right text-xs text-black/45">{invoice.currency}</p>
          </section>

          <section className="mt-10 rounded-xl bg-[#f6f6f6] p-4 text-sm leading-6 text-black/70">
            Paid in full with {gatewayLabel(invoice.gateway)} on {invoiceDate.format(new Date(invoice.paid_at))}.
            {invoice.gateway_payment_id ? <> Payment reference <span className="break-all font-medium text-black">{invoice.gateway_payment_id}</span>.</> : null}
          </section>

          <footer className="mt-10 text-sm leading-6 text-black/55">
            Thank you for making things with Lovely. Questions about this invoice? Write to {SELLER.email}.
          </footer>
        </article>
      </div>
    </main>
  );
}
