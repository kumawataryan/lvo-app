"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import dynamic from "next/dynamic";
import { ChevronRight, Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { fetchSetForTemplate } from "@/lib/sets/client";
import { isPageSettled, subscribeToPageSettled } from "@/lib/navigation/page-settled";
import { setCover, type TemplateSetDetail, type TemplateSetSummary } from "@/lib/sets/types";

// The sheet loads only once a set is opened.
const SetSheet = dynamic(() => import("@/components/set-sheet").then((module) => module.SetSheet), { ssr: false });

/** Where a craft opens when it is looked at as part of a set. */
export const setItemHref = (templateSlug: string, setSlug: string) => `/t/${templateSlug}?set=${setSlug}`;

/** The little grid that stands for a set: its first four covers. */
export function SetCovers({ covers, sizes, className = "" }: { covers: string[]; sizes: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`grid grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden bg-white ${className}`}>
      {Array.from({ length: 4 }, (_, index) => <span key={index} className="relative bg-[#ece9e4]">{covers[index] ? <Image src={covers[index]} alt="" fill sizes={sizes} className="object-cover" /> : null}</span>)}
    </span>
  );
}

// The place every card of the pile takes inside the tile.
const SET_CARD_BOX = "absolute inset-x-3 bottom-2 top-2 rounded-[20px]";
// The same picture sizes as a craft card, so the feed's copies of these pictures are reused.
const SET_CARD_SIZES = "(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 17vw, 12vw";

/**
 * A set in the home feed and on the Sets page. It is the same size and shape as a craft card, so it sits in the
 * same grid, and reads as a pile: the first craft on top, with two more cards fanned out behind it.
 * The set's name and size are written across the bottom. It opens the set in a bottom sheet.
 */
export function SetCard({ set, subscribed = false, eager = false, startOpen = false }: { set: TemplateSetSummary; subscribed?: boolean; eager?: boolean; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const t = useTranslations("sets");
  if (!set.firstSlug) return null;
  return (
    <>
    <button type="button" aria-haspopup="dialog" aria-label={t("cardLabel", { name: set.name, count: set.count })} onClick={() => setOpen(true)} className={PHOTO_STACK_TILE}>
      <CraftPile covers={set.covers} name={set.name} caption={t("cardCaption", { count: set.count })} eager={eager} />
    </button>
    {open ? <SetSheet slug={set.slug} name={set.name} count={set.count} subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** The shape of a tile that holds a photo stack: put on the button or link around it. */
export const PHOTO_STACK_TILE = "group relative block aspect-[9/16] w-full text-left transition active:scale-[0.98]";

/**
 * A pile of craft pictures the size of a craft card: the first one on top with a name and a line under it,
 * and the next two fanned out behind. Sets and categories both use it.
 */
export function CraftPile({ covers, name, caption, eager = false }: { covers: string[]; name: string; caption?: string; eager?: boolean }) {
  // Piles further down the page load their pictures once the page has loaded, like the craft cards there.
  const pageSettled = useSyncExternalStore(subscribeToPageSettled, isPageSettled, () => false);
  const cover = covers[0];
  // The two cards behind show the next crafts (the third one furthest back), so the pile is made of real crafts.
  const backs = [covers[2], covers[1]];
  const showPictures = eager || pageSettled;
  return (
    <>
      {/* The two cards underneath are the same size as the front one, tilted either way so their corners fan out.
          All three sit a little inside the tile, which keeps the tilted corners from being cut off at its edge. */}
      {backs.map((back, index) => (
        <span key={index} aria-hidden="true" className={`${SET_CARD_BOX} overflow-hidden bg-[#d9d2c6] ring-2 ring-white transition-transform duration-200 ${index === 0 ? "-rotate-[5deg] group-hover:-rotate-[7deg]" : "rotate-[4deg] group-hover:rotate-[6deg]"}`}>
          {back && showPictures ? <Image src={back} alt="" fill sizes={SET_CARD_SIZES} className="object-cover" /> : null}
        </span>
      ))}
      <span className={`${SET_CARD_BOX} overflow-hidden bg-[#f2eee8] shadow-[0_4px_14px_rgba(0,0,0,0.22)] ring-2 ring-white`}>
        {cover && showPictures ? <Image src={cover} alt="" fill sizes={SET_CARD_SIZES} className="object-cover" /> : null}
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-3 pb-3 pt-12 text-white">
          <span className="line-clamp-2 text-sm font-semibold leading-tight">{name}</span>
          {caption ? <span className="mt-0.5 block text-xs font-medium text-white/90">{caption}</span> : null}
        </span>
      </span>
    </>
  );
}

/** The set a craft was opened from (named in the link). Null without one, while loading, and when the craft is not in that set. */
export function useTemplateSet(templateSlug: string, setSlug: string | null) {
  const [loaded, setLoaded] = useState<{ key: string; set: TemplateSetDetail | null } | null>(null);
  const key = `${templateSlug}|${setSlug ?? ""}`;
  useEffect(() => {
    if (!setSlug) return;
    const controller = new AbortController();
    fetchSetForTemplate(templateSlug, setSlug, controller.signal).then((set) => setLoaded({ key: `${templateSlug}|${setSlug}`, set: set?.slug === setSlug ? set : null })).catch(() => undefined);
    return () => controller.abort();
  }, [templateSlug, setSlug]);
  if (!setSlug) return null;
  if (loaded?.key === key) return loaded.set;
  // While the next craft's answer is on its way, the strip of the set already showing stays up if that craft is in it.
  return loaded?.set?.slug === setSlug && loaded.set.items.some((item) => item.slug === templateSlug) ? loaded.set : null;
}

/** On a craft's page: the set it belongs to as one row to scroll sideways, with this craft marked. Tapping another one opens it. */
export function SetStrip({ set, currentSlug, subscribed = false }: { set: TemplateSetDetail; currentSlug: string; subscribed?: boolean }) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("sets");
  const row = useRef<HTMLDivElement>(null);
  const position = set.items.findIndex((item) => item.slug === currentSlug);
  // The craft being looked at is brought to the middle of the row.
  useEffect(() => {
    const container = row.current;
    const current = container?.querySelector<HTMLElement>("[aria-current]");
    if (container && current) container.scrollTo({ left: current.offsetLeft - (container.clientWidth - current.offsetWidth) / 2, behavior: "smooth" });
  }, [currentSlug, set.slug]);

  return (
    <section aria-label={t("stripLabel", { name: set.name })} className="rounded-2xl bg-[#f2f2f2] p-3">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black text-white"><Layers className="h-4 w-4" aria-hidden="true" /></span>
        <p className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-semibold">{set.name}</span>
          <span className="text-[11px] text-black/60">{position >= 0 ? t("positionInSet", { position: position + 1, count: set.count }) : t("setOfCrafts", { count: set.count })}</span>
        </p>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg bg-white pl-3 pr-2 text-xs font-semibold transition active:scale-95">{t("seeAll")}<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></button>
      </div>
      <div ref={row} className="-mx-3 mt-1.5 flex snap-x gap-2 overflow-x-auto px-3 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {set.items.map((item, index) => {
          const current = item.slug === currentSlug;
          const cover = setCover(item);
          return (
            <Link key={item.id} prefetch={false} replace href={setItemHref(item.slug, set.slug)} aria-current={current ? "true" : undefined} aria-label={t("itemLabel", { position: index + 1, title: item.title })} className={`relative block h-24 w-[4.5rem] shrink-0 snap-start overflow-hidden rounded-xl bg-[#e2dfda] transition active:scale-95 ${current ? "ring-2 ring-brand ring-offset-2 ring-offset-[#f2f2f2]" : "opacity-80 hover:opacity-100"}`}>
              {cover ? <Image src={cover} alt="" fill sizes="72px" className="object-cover" /> : null}
              <span className={`absolute left-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${current ? "bg-brand text-white" : "bg-black/65 text-white"}`}>{index + 1}</span>
            </Link>
          );
        })}
      </div>
      {open ? <SetSheet slug={set.slug} name={set.name} count={set.count} subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </section>
  );
}
