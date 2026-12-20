"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

import { KidAvatar } from "@/components/kid-avatar";
import { Link } from "@/i18n/navigation";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { dismissProfilePrompt, profilePromptDismissed, subscribeProfilePrompt } from "@/lib/onboarding/profile-prompt";

const SAMPLE_AVATARS = ["girls-01-poppy", "boys-01-sunny"];

/**
 * Offers the profile (who they are, their children) to an account that has none, right after a download: the craft
 * is theirs already, so this never stands between anyone and a file. "Not now" hides it on this device for good.
 */
export function ProfileCard({ next }: { /** The page to come back to afterwards. */ next: string }) {
  const t = useTranslations("craftDetail");
  // Only the browser knows whether it was dismissed, so the first HTML never has the card.
  const dismissed = useSyncExternalStore(subscribeProfilePrompt, profilePromptDismissed, () => true);
  if (dismissed) return null;
  const href = `/onboarding?next=${encodeURIComponent(next)}`;
  return (
    <aside aria-label={t("profileCardTitle")} className="rounded-2xl bg-[#fff1e0] p-4 duration-300 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex shrink-0 -space-x-2.5">
          {SAMPLE_AVATARS.map((avatar) => <KidAvatar key={avatar} avatar={avatar} size={40} className="ring-2 ring-[#fff1e0]" />)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug tracking-tight">{t("profileCardTitle")}</p>
          <p className="mt-0.5 text-sm leading-5 text-black/65">{t("profileCardBody")}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link prefetch={false} href={href} onClick={() => startNavigationProgress(href)} className="flex h-11 flex-1 items-center justify-center rounded-xl bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.98]">{t("profileCardAction")}</Link>
        <button type="button" onClick={dismissProfilePrompt} className="h-11 shrink-0 rounded-xl px-4 text-sm font-semibold text-black/65 transition hover:text-black active:scale-[0.98]">{t("profileCardDismiss")}</button>
      </div>
    </aside>
  );
}
