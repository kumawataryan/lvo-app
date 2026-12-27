"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { startNavigationProgress } from "@/lib/navigation/progress";

import { ToolRow } from "./color-online";

/** For someone with a plan, on the page about it: coloring online without a limit is part of it. Leads to the page with all that can be colored. */
export function ColoringInPlan({ className = "" }: { className?: string }) {
  const t = useTranslations("subscription");
  const tMedia = useTranslations("craftMedia");
  const tTiles = useTranslations("tiles");
  return (
    <Link prefetch={false} href="/color-online" onNavigate={() => startNavigationProgress("/color-online")} className={`@container relative block overflow-hidden rounded-2xl bg-[#ffd23f] text-black transition active:scale-[0.98] ${className}`}>
      <span className="block p-5 pr-24 @min-[300px]:pr-30 @min-[330px]:pr-36 @min-[500px]:pr-48">
        <span className="block text-xs font-medium text-black/60">{t("manage.included")}</span>
        <span className="mt-1 block text-balance text-xl font-semibold leading-tight tracking-tight">{tMedia("benefits.color")}</span>
        {/* In front of the crayons, where the card is narrow and the word long. */}
        <span className="relative z-10 mt-4 inline-flex h-11 items-center whitespace-nowrap rounded-xl bg-black px-4 text-sm font-semibold text-white">{tTiles("colorOnlinePick")}</span>
      </span>
      <ToolRow className="inset-y-0 right-2 w-20 @min-[300px]:w-26 @min-[330px]:w-32 @min-[500px]:right-4 @min-[500px]:w-40" />
    </Link>
  );
}
