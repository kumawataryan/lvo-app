import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, FileText } from "lucide-react";

import { BackButton } from "@/components/back-button";
import { getSessionUser } from "@/lib/auth/session";
import { invoiceDate, invoiceLine, invoiceMoney, invoiceNumber } from "@/lib/invoices/format";
import { invoicesForUser } from "@/lib/invoices/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoices", robots: { index: false } };

export default async function InvoicesPage() {
  const user = await getSessionUser(await createSupabaseAuthServerClient());
  if (!user) redirect("/login?next=/invoices");
  const invoices = await invoicesForUser(user.id);

  return (
    <main className="fixed inset-0 overflow-y-auto bg-white text-black">
      <div className="mx-auto w-full max-w-2xl px-5 pb-10 pt-5">
        <BackButton label="Back to profile" href="/profile" />
        <h1 className="mt-4 text-xl font-semibold tracking-tight">Invoices</h1>
        <p className="mt-1 text-sm text-black/55">One for every payment. Open one to download it as a PDF.</p>

        {invoices?.length ? (
          <ul className="mt-6 space-y-2">
            {invoices.map((invoice) => (
              <li key={invoice.id}>
                <Link prefetch={false} href={`/invoices/${invoice.id}`} className="flex items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 transition active:scale-[0.98]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><FileText className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{invoiceLine(invoice).title}</span>
                    <span className="mt-1 block truncate text-xs text-black/55">{invoiceNumber(invoice.number)}, {invoiceDate.format(new Date(invoice.paid_at))}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{invoiceMoney(invoice.amount, invoice.currency)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-2xl bg-[#f2f2f2] p-6 text-sm text-black/60">
            {invoices === null ? "Invoices aren't available just yet. Please check back soon." : "No invoices yet. When you buy a plan, its invoice appears here."}
          </div>
        )}
      </div>
    </main>
  );
}
