"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { PAPER_SIZES, toPaperSize } from "@/lib/paper-size";
import { setPaperSize, usePaperSize } from "@/lib/paper-size-client";

/** The paper size menu. One choice for the whole site: every Download and Print gives the file in this size. */
export function PaperSizeSelect({ className = "bg-[#f2f2f2]" }: { /** Its background. */ className?: string }) {
  const t = useTranslations("paper");
  const size = usePaperSize();
  return (
    <span className={`relative inline-flex h-9 shrink-0 items-center rounded-lg text-sm font-semibold ${className}`}>
      <select aria-label={t("sizeLabel")} value={size} onChange={(event) => setPaperSize(toPaperSize(event.target.value) ?? "a4")} className="h-full cursor-pointer appearance-none rounded-lg bg-transparent pl-3 pr-8 outline-none focus-visible:ring-2 focus-visible:ring-brand">
        {PAPER_SIZES.map((option) => <option key={option} value={option}>{t(`sizes.${option}`)}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-black/55" aria-hidden="true" />
    </span>
  );
}
