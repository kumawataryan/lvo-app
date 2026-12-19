import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { ChevronRight, Plus } from "lucide-react";

import { KidAvatar } from "@/components/kid-avatar";
import type { FamilyKid } from "@/lib/onboarding/server";
import { AccountPage } from "@/components/account-page";

const MAX_KIDS = 5;

/** The children on this account. Each row opens that child's own screen; adding one opens a separate screen too. */
export function KidsList({ kids }: { kids: FamilyKid[] }) {
  const t = useTranslations("kids");
  const age = (birthYear: number) => {
    const years = new Date().getFullYear() - birthYear;
    return years < 1 ? t("ageUnderOne") : t("ageYears", { years });
  };
  return (
    <AccountPage backLabel={t("backToProfile")} title={t("title")} intro={t("intro")}>
        <ul className="space-y-2">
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
    </AccountPage>
  );
}
