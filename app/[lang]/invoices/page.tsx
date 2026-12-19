import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";
import { ChevronRight, FileText } from "lucide-react";

import { BackButton } from "@/components/back-button";
import { getSessionUser } from "@/lib/auth/session";
import { invoiceDateFor, invoiceMoney, invoiceNumber } from "@/lib/invoices/format";
import { invoicesForUser } from "@/lib/invoices/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invoices");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function InvoicesPage() {
  const user = await getSessionUser(await createSupabaseAuthServerClient());
  if (!user) redirect(await localHref("/login?next=/invoices"));
  const invoices = await invoicesForUser(user.id);
  const t = await getTranslations("invoices");
  const dates = invoiceDateFor(await getLocale());

  return (
    <main className="fixed inset-0 overflow-y-auto bg-white text-black">
      <div className="mx-auto w-full max-w-2xl px-5 pb-10 pt-5">
        <BackButton label={t("backToProfile")} href="/profile" />
        <h1 className="mt-4 text-xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="mt-1 text-sm text-black/55">{t("intro")}</p>

        {invoices?.length ? (
          <ul className="mt-6 space-y-2">
            {invoices.map((invoice) => (
              <li key={invoice.id}>
                <Link prefetch={false} href={`/invoices/${invoice.id}`} className="flex items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 transition active:scale-[0.98]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><FileText className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{t(`lineTitle.${invoice.plan_id}`)}</span>
                    <span className="mt-1 block truncate text-xs text-black/55">{t("listMeta", { number: invoiceNumber(invoice.number), date: dates.format(new Date(invoice.paid_at)) })}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{invoiceMoney(invoice.amount, invoice.currency)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6 rounded-2xl bg-[#f2f2f2] p-6 text-sm text-black/60">
            {invoices === null ? t("unavailable") : t("empty")}
          </div>
        )}
      </div>
    </main>
  );
}
