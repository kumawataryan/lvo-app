"use client";

import { withContentLang } from "@/lib/content/lang-param";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { DeckCard } from "@/components/craft-app";
import { categoryPath } from "@/lib/templates/category-path";
import type { TemplateCategory } from "@/lib/templates/types";

type Loaded = { categories: TemplateCategory[]; covers: Record<string, string[]> };

// Kept between openings, so only the first one waits.
let lastLoaded: Loaded | null = null;

/** Every main category as the same deck of cards as on the Categories page, in a panel as wide as the screen under the top bar. */
export function CategoriesMenu({ onClose }: { onClose: () => void }) {
  const t = useTranslations("categories");
  const tCommon = useTranslations("common");
  const [loaded, setLoaded] = useState(lastLoaded);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(withContentLang("/api/categories"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Categories failed to load");
        const { data, covers } = (await response.json()) as { data: TemplateCategory[]; covers?: Record<string, string[]> };
        lastLoaded = { categories: data.filter((category) => !category.parentId), covers: covers ?? {} };
        setLoaded(lastLoaded);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  // One row for up to eight categories; more go on to the next.
  const columns = Math.min(loaded?.categories.length || 6, 8);
  return (
    <>
      {/* The page steps back while the menu is open. It takes no clicks: moving onto it closes the menu. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-full z-[65] h-screen bg-black/30 duration-200 animate-in fade-in motion-reduce:animate-none" />
      <div role="region" aria-label={t("title")} className="absolute inset-x-0 top-full z-[70] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-b-[28px] bg-white px-5 pb-8 pt-4 text-black duration-200 animate-in fade-in slide-in-from-top-2 motion-reduce:animate-none">
        {!loaded && failed ? (
          <p className="py-10 text-center text-sm text-black/60">
            {t("loadFailed")}
            <button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }} className="ml-2 font-semibold text-black underline">{tCommon("tryAgain")}</button>
          </p>
        ) : (
          <div className="grid justify-center gap-x-5 gap-y-6" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 220px))` }} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) onClose(); }}>
            {loaded ? loaded.categories.map((category) => (
              <DeckCard key={category.id} eager href={categoryPath(category.slug)} picture={loaded.covers[category.id]?.[0]} name={category.name} caption={category.templateCount ? t("craftCount", { count: category.templateCount }) : undefined} />
            )) : Array.from({ length: columns }, (_, index) => (
              <div key={index} aria-hidden="true" className="animate-pulse pt-3.5 motion-reduce:animate-none"><div className="aspect-square rounded-[20px] bg-[#f2eee8]" /><div className="mt-2.5 h-4 w-2/3 rounded bg-[#f2eee8]" /><div className="mt-1.5 h-3 w-1/3 rounded bg-[#f2eee8]" /></div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
