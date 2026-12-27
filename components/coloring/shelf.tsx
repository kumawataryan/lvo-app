"use client";

import Image from "next/image";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";

import { BackButton } from "@/components/back-button";
import { BottomNav, tabRoute, TemplateTopBar, type Tab as SiteTab } from "@/components/craft-app";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Link, useRouter } from "@/i18n/navigation";
import { colorPath, workPath } from "@/lib/coloring/pictures";
import { TWICE_MS } from "@/lib/coloring/taps";
import { deleteWork } from "@/lib/coloring/works";
import { startNavigationProgress } from "@/lib/navigation/progress";

import type { ShownWork } from "./use-works";

// What the pages around the coloring tool share. They look like the site's other pages: only the tool itself is different.

// The site's template card (TemplateCard in ../craft-app.tsx): the picture and nothing else.
export const CARD = "template-card relative m-0 block w-full cursor-pointer touch-pan-x touch-pan-y overflow-hidden rounded-[22px] bg-[#f2eee8] p-0 ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
// The buttons of the site's sheets.
const BUTTON = "flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.99]";
const QUIET = `${BUTTON} mt-2 bg-[#f2f2f2] text-black`;

export const useWorkName = () => {
  const t = useTranslations("coloring");
  return ({ sheet: { name, only, page } }: Pick<ShownWork, "sheet">) => (only ? name : t("pageOf", { name, page }));
};

/** The site's bars with what is given between them. The title is only heard. With `onBack` a back button is all there is above it: no logo and no search. */
export function ColoringShelf({ title, subscribed, onBack, scroller, children }: { title: string; subscribed: boolean; onBack?: () => void; scroller?: Ref<HTMLDivElement>; children: ReactNode }) {
  const router = useRouter();
  const navigate = (next: SiteTab) => { startNavigationProgress(tabRoute(next)); router.push(tabRoute(next)); };

  // No pinching here, nor on the sheet and the shade around it: in Safari the tool would then open enlarged. Everything that
  // scrolls has to say so once more for itself.
  useEffect(() => {
    document.body.style.touchAction = "pan-x pan-y";
    return () => { document.body.style.touchAction = ""; };
  }, []);

  return (
    <main className="h-dvh w-full overflow-hidden bg-white text-black">
      <div className="flex h-full w-full flex-col bg-white">
        <div className="shrink-0 pt-[env(safe-area-inset-top)]">
          <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={navigate} hideSearch={Boolean(onBack)} leading={onBack ? <BackButton onClick={onBack} /> : undefined} />
        </div>
        {/* Its size is known to what is in it (cqw, cqh). */}
        <div ref={scroller} className={`relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-y-auto overscroll-y-contain bg-white px-3 [container-type:size] [scrollbar-width:none] md:px-4 lg:px-5 [&::-webkit-scrollbar]:hidden ${onBack ? "pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-1 md:pb-5" : "pb-[calc(114px+max(0.625rem,env(safe-area-inset-bottom)))] min-[1033px]:pb-24"}`}>
          <h1 className="sr-only">{title}</h1>
          {children}
        </div>
        {/* None of its tabs is this page: "products" is the one it does not show. */}
        {onBack ? null : <BottomNav subscribed={subscribed} active="products" onChange={navigate} />}
      </div>
    </main>
  );
}

/** One picture to color. With `begun`, a tap asks whether to go on with that one. With `onLocked`, it needs a plan. */
export function PictureCard({ href, label, begun, onBegun, onLocked, className = "", children }: { href: string; label: string; begun?: ShownWork; onBegun?: (work: ShownWork) => void; onLocked?: () => void; className?: string; children: ReactNode }) {
  return (
    <Link
      prefetch={false}
      href={href}
      draggable={false}
      aria-label={label}
      aria-haspopup={begun || onLocked ? "dialog" : undefined}
      onNavigate={(event) => {
        if (onLocked) { event.preventDefault(); onLocked(); }
        else if (begun && onBegun) { event.preventDefault(); onBegun(begun); }
        else startNavigationProgress(href);
      }}
      className={`${CARD} ${className}`}
    >
      {children}
    </Link>
  );
}

/** A craft's own picture, whole, like on its card everywhere else. */
export const CraftPicture = ({ src, eager }: { src: string; eager: boolean }) => (
  <Image src={src} alt="" width={900} height={1200} draggable={false} loading={eager ? "eager" : "lazy"} sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 20vw, 17vw" className="block h-auto w-full" />
);

/** The sheet for a picture they colored: go on with it, start again if its craft is still there, or delete it. `onDeleted` is called once its card has gone. */
export function useWorkSheet(onDeleted: () => void, craftIsThere: (work: ShownWork) => boolean = () => true) {
  const t = useTranslations("coloring");
  const nameOf = useWorkName();
  /** The work in the sheet. It stays there while the sheet closes. */
  const [work, setWork] = useState<ShownWork | null>(null);
  const [open, setOpen] = useState(false);
  /** Whether to delete it is being asked. False again after "Keep it", null when it was never asked. */
  const [asking, setAsking] = useState<boolean | null>(null);
  /** When something else came into the sheet. */
  const changedAt = useRef(0);
  useEffect(() => { if (open) changedAt.current = performance.now(); }, [open, asking]);
  const tooSoon = () => performance.now() - changedAt.current < TWICE_MS;
  const remove = (id: string) => {
    setOpen(false);
    void deleteWork(id).then(onDeleted, () => {});
  };
  const goOn = work && workPath(work.id, work.sheet), again = work && colorPath(work.sheet);

  const sheet = (
    <Drawer open={open} onOpenChange={(next) => { if (!next && !tooSoon()) setOpen(false); }}>
      <DrawerContent className="touch-pan-y!" onClickCapture={(event) => { if (tooSoon()) { event.preventDefault(); event.stopPropagation(); } }}>
        {work && asking ? (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Trash2 aria-hidden="true" className="h-5 w-5" /></div>
            <DrawerTitle className="mt-5 text-xl font-semibold tracking-tight">{t("art.deleteTitle")}</DrawerTitle>
            <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">{t("art.deleteBody")}</DrawerDescription>
            <button type="button" onClick={() => remove(work.id)} className={`${BUTTON} mt-6 bg-red-600 text-white`}>{t("art.deleteYes")}</button>
            <button type="button" autoFocus onClick={() => setAsking(false)} className={QUIET}>{t("art.deleteNo")}</button>
          </>
        ) : work && goOn && again ? (
          <>
            <DrawerTitle className="text-xl font-semibold tracking-tight">{nameOf(work)}</DrawerTitle>
            {/* On a phone on its side the picture stands beside the buttons, so all of it is in view. */}
            <div className="mt-4 [@media(max-height:500px)]:flex [@media(max-height:500px)]:items-center [@media(max-height:500px)]:gap-5">
              <div className="mx-auto mb-5 aspect-[3/4] w-44 shrink-0 overflow-hidden rounded-[22px] bg-white ring-1 ring-black/10 [@media(max-height:500px)]:mb-0 [@media(max-height:500px)]:w-32">
                {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser */}
                <img src={work.address} alt="" draggable={false} className="size-full object-contain" />
              </div>
              <div className="min-w-0 flex-1">
                <Link prefetch={false} href={goOn} onNavigate={() => startNavigationProgress(goOn)} className={`${BUTTON} bg-black text-white`}>{t("keepColoring")}</Link>
                {craftIsThere(work) ? <Link prefetch={false} href={again} onNavigate={() => startNavigationProgress(again)} className={QUIET}>{t("startAgain")}</Link> : null}
                <button type="button" autoFocus={asking === false} onClick={() => setAsking(true)} className={`${BUTTON} mt-2 bg-[#f2f2f2] text-red-600`}><Trash2 aria-hidden="true" className="h-4 w-4" />{t("art.delete")}</button>
              </div>
            </div>
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
  return { sheet, look: (next: ShownWork) => { setWork(next); setAsking(null); setOpen(true); } };
}
