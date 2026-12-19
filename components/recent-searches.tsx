"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Clock3, X } from "lucide-react";

import { forgetSearch, noRecentSearches, readRecentSearches, subscribeRecentSearches } from "@/lib/search/recent";

/** The last few searches: tap one to run it again, or × to remove it. */
export function RecentSearches({ onPick, empty = null }: { onPick: (query: string) => void; empty?: ReactNode }) {
  const t = useTranslations("search");
  const recent = useSyncExternalStore(subscribeRecentSearches, readRecentSearches, noRecentSearches);
  if (!recent.length) return empty;
  return (
    <div>
      <p className="px-1 pb-2 pt-1 text-xs font-medium text-black/55">{t("recent")}</p>
      <ul>
        {recent.map((item) => (
          <li key={item} className="flex items-center rounded-xl transition hover:bg-black/[0.04]">
            <button type="button" onClick={() => onPick(item)} className="flex h-11 min-w-0 flex-1 items-center gap-3 px-3 text-left text-sm text-black/75">
              <Clock3 aria-hidden="true" className="h-4 w-4 shrink-0 text-black/30" />
              <span className="truncate">{item}</span>
            </button>
            <button type="button" aria-label={t("removeRecent", { term: item })} onClick={() => forgetSearch(item)} className="flex h-11 w-10 shrink-0 items-center justify-center text-black/30 transition hover:text-black">
              <X className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
