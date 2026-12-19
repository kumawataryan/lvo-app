import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { ChevronRight, Plus } from "lucide-react";

import { KidAvatar } from "@/components/kid-avatar";
import type { FamilyKid } from "@/lib/onboarding/server";
import { BackButton } from "@/components/back-button";

const MAX_KIDS = 5;

/** The children on this account. Each row opens that child's own screen; adding one opens a separate screen too. */
export function KidsList({ kids }: { kids: FamilyKid[] }) {
  const t = useTranslations("kids");
  const age = (birthYear: number) => {
    const years = new Date().getFullYear() - birthYear;
    return years < 1 ? t("ageUnderOne") : t("ageYears", { years });
  };
  return (
    <main className="min-h-dvh bg-white text-black">
      <div className="w-full px-3 pb-10 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-4 lg:px-5">
        <header className="relative flex h-14 items-center justify-center min-[1033px]:justify-start min-[1033px]:gap-4">
          <BackButton label={t("backToProfile")} href="/profile" className="absolute left-0 min-[1033px]:static" />
          <h1 className="text-base font-semibold min-[1033px]:text-3xl min-[1033px]:tracking-tight">{t("title")}</h1>
        </header>

        <ul className="mx-auto mt-4 w-full max-w-xl space-y-2 min-[1033px]:mt-5">
          {kids.map((kid) => (
            <li key={kid.id}>
              <Link prefetch={false} href={`/kids/${kid.id}`} className="flex items-center gap-3 rounded-2xl bg-[#f2f2f2] p-3 transition hover:bg-[#ebebeb] active:scale-[.99]">
                <KidAvatar avatar={kid.avatar} size={56} className="bg-white" />
                <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{kid.name}</span><span className="mt-0.5 block text-sm text-black/55">{age(kid.birthYear)}</span></span>
                <ChevronRight className="mr-1 h-5 w-5 shrink-0 text-black/25" />
              </Link>
            </li>
          ))}
          {kids.length < MAX_KIDS ? (
            <li>
              <Link prefetch={false} href="/kids/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-black/20 p-3 transition hover:border-black/40 active:scale-[.99]">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#f2f2f2]"><Plus className="h-5 w-5" /></span>
                <span className="text-[15px] font-semibold">{t("addChild")}</span>
              </Link>
            </li>
          ) : null}
        </ul>
      </div>
    </main>
  );
}
