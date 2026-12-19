"use client";

import { useRouter } from "@/i18n/navigation";
import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { TemplateTopBar } from "@/components/craft-app";
import { SetCard } from "@/components/template-sets";
import type { TemplateSetSummary } from "@/lib/sets/types";
import { BackButton } from "@/components/back-button";

export function SetsScreen({ sets, subscribed, openSlug = null }: { sets: TemplateSetSummary[]; subscribed: boolean; openSlug?: string | null }) {
  const router = useRouter();
  const t = useTranslations("sets");
  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} alwaysShowNav leading={<BackButton label={t("backToHome")} onClick={() => router.push("/")} />} />
      </div>
      <div className="min-h-dvh w-full bg-white px-3 pb-8 md:px-4 lg:px-5">
        <header className="pt-1">
          <h1 className="text-2xl font-semibold tracking-tight min-[1033px]:text-3xl">{t("title")}</h1>
          <p className="mt-0.5 text-sm text-black/60">{t("intro")}</p>
        </header>
        {/* Set cards use the same columns and gaps as the craft feed. */}
        {sets.length ? (
          <div className="mt-5 grid grid-cols-2 items-start gap-5 sm:grid-cols-3 md:gap-6 lg:grid-cols-4 min-[1033px]:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
            {sets.map((set, index) => <SetCard key={set.id} set={set} subscribed={subscribed} eager={index < 4} startOpen={set.slug === openSlug} />)}
          </div>
        ) : (
          <div className="mx-auto flex min-h-[50dvh] max-w-xs flex-col items-center justify-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f2f2f2]"><Layers className="h-6 w-6 text-black/55" /></span>
            <h2 className="mt-5 text-lg font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-black/60">{t("emptyBody")}</p>
            <button type="button" onClick={() => router.push("/")} className="mt-6 flex h-12 items-center justify-center rounded-2xl bg-black px-6 text-sm font-semibold text-white transition active:scale-95 hover:bg-neutral-800">{t("browseCrafts")}</button>
          </div>
        )}
      </div>
    </main>
  );
}
