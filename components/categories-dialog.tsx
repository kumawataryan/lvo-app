"use client";

import { withContentLang } from "@/lib/content/lang-param";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { ArrowLeft, BookOpen, ChevronRight, CirclePlay, Puzzle } from "lucide-react";

import { useStoryPlayer } from "@/components/story-player";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { SHOW_SPECIAL_SECTIONS } from "@/lib/features";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { categoryPath } from "@/lib/templates/category-path";
import type { TemplateCategory } from "@/lib/templates/types";

const SPECIAL = [
  { href: "/craft-classes", label: "craftClasses", Icon: CirclePlay },
  { href: "/stories", label: "stories", Icon: BookOpen },
  { href: "/games", label: "games", Icon: Puzzle },
] as const;

// Same back button as the category page and filters.
const ACTION_CLASS = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2] text-black transition active:scale-95 hover:bg-[#e9e9e9] min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-2xl";

// Shown straight away on the next open, while a fresh copy loads.
let lastLoaded: TemplateCategory[] | null = null;

/** All categories in a modal, so choosing one doesn't mean leaving the page first. */
export function CategoriesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent widthClassName="max-w-[520px]">
        {open ? <CategoriesDialogBody onClose={() => onOpenChange(false)} /> : null}
      </DrawerContent>
    </Drawer>
  );
}

function CategoriesDialogBody({ onClose }: { onClose: () => void }) {
  const t = useTranslations("categories");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const player = useStoryPlayer();
  const [categories, setCategories] = useState(lastLoaded);
  const [openGroupId, setOpenGroupId] = useState<string | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(withContentLang("/api/categories"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Categories failed to load");
        lastLoaded = ((await response.json()) as { data: TemplateCategory[] }).data;
        setCategories(lastLoaded);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);

  const go = (href: string) => {
    // A story that is open keeps playing in the corner, as it does when switching tabs.
    if (player.story && !player.minimized) player.minimize();
    onClose();
    startNavigationProgress(href);
    router.push(href);
  };
  const roots = categories?.filter((category) => !category.parentId) ?? [];
  const typesOf = (id: string) => categories?.filter((category) => category.parentId === id) ?? [];
  // Until something is tapped, it opens on the group whose type is being viewed, like the filter does.
  const viewedGroup = roots.find((category) => typesOf(category.id).some((type) => pathname === categoryPath(category.slug, type.slug)));
  const openGroup = openGroupId === undefined ? viewedGroup ?? null : roots.find((category) => category.id === openGroupId) ?? null;

  const tile = (key: string, name: string, templateCount: number | undefined, selected: boolean, onClick: () => void, hasTypes = false) => (
    <button key={key} type="button" aria-current={selected ? "page" : undefined} onClick={onClick} className={`flex h-14 min-w-0 items-center gap-2 rounded-2xl px-4 text-left text-[15px] font-medium transition active:scale-[0.98] ${selected ? "bg-brand text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {templateCount ? <span className={`shrink-0 text-sm font-normal tabular-nums ${selected ? "text-white/90" : "text-black/55"}`}>{templateCount}<span className="sr-only"> {t("itemCount", { count: templateCount })}</span></span> : null}
      {hasTypes ? <ChevronRight aria-hidden="true" className={`-mr-1 h-4 w-4 shrink-0 ${selected ? "text-white/70" : "text-black/30"}`} strokeWidth={2.2} /> : null}
    </button>
  );

  return (
    <>
      <div aria-hidden="true" className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />
      {openGroup ? (
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" aria-label={t("backToAll")} onClick={() => setOpenGroupId(null)} className={ACTION_CLASS}><ArrowLeft className="h-5 w-5" /></button>
          <DrawerTitle className="truncate text-lg font-semibold tracking-tight">{openGroup.name}</DrawerTitle>
        </div>
      ) : <DrawerTitle className="sr-only">{t("title")}</DrawerTitle>}
      <DrawerDescription className="sr-only">{t("description")}</DrawerDescription>

      {openGroup ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {tile("all", t("allOf", { name: openGroup.name }), openGroup.templateCount, pathname === categoryPath(openGroup.slug), () => go(categoryPath(openGroup.slug)))}
          {typesOf(openGroup.id).map((type) => tile(type.id, type.name, type.templateCount, pathname === categoryPath(openGroup.slug, type.slug), () => go(categoryPath(openGroup.slug, type.slug))))}
        </div>
      ) : categories ? (
        <div className="grid grid-cols-2 gap-2">
          {roots.map((category) => {
            const hasTypes = typesOf(category.id).length > 0;
            return tile(category.id, category.name, category.templateCount, pathname === categoryPath(category.slug) || pathname.startsWith(`${categoryPath(category.slug)}/`), () => (hasTypes ? setOpenGroupId(category.id) : go(categoryPath(category.slug))), hasTypes);
          })}
        </div>
      ) : failed ? (
        <div className="mt-3 rounded-2xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/55">
          {t("loadFailed")}
          <button type="button" onClick={() => { setFailed(false); setAttempt(attempt + 1); }} className="ml-2 font-semibold text-black underline">{tCommon("tryAgain")}</button>
        </div>
      ) : (
        <div aria-label={t("loading")} className="grid animate-pulse grid-cols-2 gap-2">
          {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-14 rounded-2xl bg-[#f2f2f2]" />)}
        </div>
      )}

      {openGroup || !SHOW_SPECIAL_SECTIONS ? null : <div className="mt-4 grid grid-cols-3 gap-2 border-t border-black/[0.07] pt-4">
        {SPECIAL.map(({ href, label, Icon }) => (
          <button key={href} type="button" aria-current={pathname === href ? "page" : undefined} onClick={() => go(href)} className={`flex h-16 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium transition active:scale-[0.98] ${pathname === href ? "bg-brand text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}>
            <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} />
            {t(label)}
          </button>
        ))}
      </div>}
      <p className="mt-3 text-left text-xs leading-none text-black/55">{t("tapOutside")}</p>
    </>
  );
}
