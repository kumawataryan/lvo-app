"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { startNavigationProgress } from "@/lib/navigation/progress";
import type { CraftColoring } from "@/lib/templates/coloring-shared";

/** One page of a coloring craft in the grid of the craft's own page: a tap opens it in the tool. With `onLocked`, it needs a plan. */
export function ColorPageCard({ page: { page, width, height, picture }, name, href, eager, onLocked }: { page: CraftColoring["pages"][number]; name: string; href: string; eager: boolean; onLocked?: () => void }) {
  const t = useTranslations("coloring");
  return (
    <Link
      prefetch={false}
      href={href}
      draggable={false}
      aria-label={t("colorNamed", { name: t("pageOf", { name, page }) })}
      aria-haspopup={onLocked ? "dialog" : undefined}
      onNavigate={(event) => { if (onLocked) { event.preventDefault(); onLocked(); } else startNavigationProgress(href); }}
      className="template-card relative block w-full overflow-hidden rounded-[22px] bg-white ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already in the size and format it needs */}
      <img src={picture} alt="" width={width} height={height} draggable={false} loading={eager ? "eager" : "lazy"} className="block h-auto w-full" />
    </Link>
  );
}
