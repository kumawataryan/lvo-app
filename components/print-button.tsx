"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

/** Opens the browser's print dialog, where "Save as PDF" is one of the printers. */
export function PrintButton({ className = "" }: { className?: string }) {
  const t = useTranslations("printing");
  return (
    <button type="button" onClick={() => window.print()} className={`inline-flex h-12 items-center gap-2 rounded-xl bg-black px-5 text-sm font-semibold text-white transition active:scale-[0.98] ${className}`}>
      <Printer className="h-4 w-4" />{t("downloadPdf")}
    </button>
  );
}
