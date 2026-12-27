"use client";

import { Palette } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { CategoriesIcon, CategoryOutlineIcon, GiftIcon, GiftSolidIcon } from "@/components/app-icons";
import { cardMark, filterChipClass, MasonryColumns } from "@/components/craft-app";
import { LanguageChip } from "@/components/language-switcher";
import { localizeHref, type Locale } from "@/i18n/config";
import { pictureIdOf } from "@/lib/coloring/pictures";
import { openDownloadLimit } from "@/lib/downloads/quota-client";
import type { ColoringCard, ColoringType } from "@/lib/templates/coloring-sheets";

import { CARD, ColoringShelf, CraftPicture, PictureCard, useWorkName, useWorkSheet } from "./shelf";
import { useWorks } from "./use-works";

/** A tag above the pictures shows some of them, or what they have colored themselves. */
type Tag = { id: string; label: string; icon: ReactNode };
const ALL = "all", ART = "art", FREE = "free";

const tagButton = (id: string) => document.getElementById(`coloring-tag-${id}`);

/** Pick a picture to color, or go on with one of their own. */
export function ColoringGallery({ initialTag, subscribed, mayColorPaid, crafts, types }: { initialTag: string | null; subscribed: boolean; mayColorPaid: boolean; crafts: ColoringCard[]; types: ColoringType[] }) {
  const t = useTranslations("coloring");
  const tCard = useTranslations("craftCard");
  const tBrowse = useTranslations("craftBrowse");
  const locale = useLocale() as Locale;
  const nameOf = useWorkName();
  const { works, failed } = useWorks();
  const scroller = useRef<HTMLDivElement>(null);

  const tags: Tag[] = [
    { id: ALL, label: tBrowse("all"), icon: <CategoriesIcon /> },
    { id: ART, label: t("tabArt"), icon: <CategoryOutlineIcon name="coloring" /> },
    ...(crafts.some(({ isFree }) => isFree) && crafts.some(({ isFree }) => !isFree) ? [{ id: FREE, label: tCard("free"), icon: <GiftIcon /> }] : []),
    ...types.map(({ slug, name, icon }) => ({ id: slug, label: name, icon: <CategoryOutlineIcon name={name} icon={icon} /> })),
  ];
  const known = (id: string | null) => (tags.some((one) => one.id === id) ? (id as string) : ALL);
  const [tag, setTag] = useState(known(initialTag));
  // Back brings the page as it was first opened, but with the address it was left with: the address counts.
  const address = known(useSearchParams().get("tag"));
  const [followed, setFollowed] = useState(tag);
  if (address !== followed) { setFollowed(address); setTag(address); }
  // A deleted one's card goes away with it, so the keyboard goes on from the tags.
  const { sheet, look } = useWorkSheet(() => { if (tag === ART) tagButton(ART)?.focus({ preventScroll: true }); }, ({ picture }) => crafts.some(({ id }) => picture.startsWith(`${id}:`)));

  const show = (next: string) => {
    setTag(next);
    // Also from further down, the new pictures are seen from the first one.
    scroller.current?.scrollTo({ top: 0 });
    // The address follows, so a refresh opens the same side.
    window.history.replaceState(null, "", localizeHref(next === ALL ? "/color-online" : `/color-online?tag=${next}`, locale));
    tagButton(next)?.focus({ preventScroll: true });
    tagButton(next)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  const move = (event: KeyboardEvent) => {
    const at = tags.findIndex(({ id }) => id === tag), last = tags.length - 1;
    const next = ({ ArrowLeft: at ? at - 1 : last, ArrowRight: at < last ? at + 1 : 0, Home: 0, End: last } as Partial<Record<string, number>>)[event.key];
    if (next !== undefined) { event.preventDefault(); show(tags[next].id); }
  };

  const type = types.find(({ slug }) => slug === tag);
  const shown = tag === FREE ? crafts.filter(({ isFree }) => isFree) : type ? crafts.filter((craft) => craft.types.includes(type.id)) : crafts;
  const cards = shown.map(({ id, slug, title, picture, isFree, page }, index) => ({
    key: id,
    node: (
      <PictureCard
        href={`/color-online/${slug}`}
        label={t("colorNamed", { name: title })}
        begun={page ? works?.find((work) => work.picture === pictureIdOf(id, page)) : undefined}
        onBegun={look}
        onLocked={isFree || mayColorPaid ? undefined : () => openDownloadLimit("paid")}
      >
        {picture ? <CraftPicture src={picture} eager={index < 3} /> : <span className="flex aspect-[3/4] items-center justify-center p-4 text-center text-sm font-semibold">{title}</span>}
        {isFree && !subscribed ? <span role="img" aria-label={tCard("free")} className={`absolute left-2 top-2 ${cardMark}`}><GiftSolidIcon /></span> : null}
      </PictureCard>
    ),
  }));

  return (
    <>
      <ColoringShelf title={t("metaTitle")} subscribed={subscribed} scroller={scroller}>
        {/* The row of filters above the site's other lists (HomeFilterBar), with the same room around it. */}
        <div className="sticky top-0 z-30 -mx-3 mb-2 bg-white md:-mx-4 lg:-mx-5 min-[1033px]:mb-6">
          <div className="flex touch-pan-x touch-pan-y items-center gap-2 overflow-x-auto px-3 pb-3 [scrollbar-width:none] md:px-4 lg:px-5 min-[1033px]:pt-0.5 [&::-webkit-scrollbar]:hidden">
            <div role="tablist" aria-label={t("show")} onKeyDown={move} className="flex shrink-0 gap-2">
              {tags.map(({ id, label, icon }) => (
                <button key={id} type="button" role="tab" id={`coloring-tag-${id}`} aria-selected={tag === id} aria-controls={`coloring-panel-${id === ART ? "art" : "pictures"}`} tabIndex={tag === id ? 0 : -1} onClick={() => show(id)} className={`${filterChipClass(tag === id)} ${tag === id ? "" : "[&>svg:first-child]:text-neutral-600"}`}>
                  {icon}
                  {label}
                </button>
              ))}
            </div>
            {/* Phones have no top bar for the language button. */}
            <LanguageChip className="flex min-[1033px]:hidden" />
          </div>
        </div>

        <div role="tabpanel" id="coloring-panel-pictures" aria-labelledby={`coloring-tag-${tag === ART ? ALL : tag}`} hidden={tag === ART}>
          <MasonryColumns items={cards} />
        </div>

        <div role="tabpanel" id="coloring-panel-art" aria-labelledby="coloring-tag-art" hidden={tag !== ART}>
          {works?.length ? (
            <>
              <MasonryColumns items={works.map((shown) => ({
                key: shown.id,
                node: (
                  <button type="button" aria-label={t("openNamed", { name: nameOf(shown) })} aria-haspopup="dialog" onClick={() => look(shown)} className={CARD}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser */}
                    <img src={shown.address} alt="" draggable={false} style={{ aspectRatio: shown.sheet.width / shown.sheet.height }} className="block w-full object-cover" />
                  </button>
                ),
              }))} />
              <p className="mt-6 text-pretty text-sm leading-6 text-black/55">{t("art.onThisDevice")}</p>
            </>
          ) : works ? (
            <div className="mx-auto flex min-h-[50dvh] max-w-xs flex-col items-center justify-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f2f2f2]"><Palette aria-hidden="true" className="h-6 w-6 text-black/55" /></span>
              <h2 className="mt-5 text-lg font-semibold">{t("art.emptyTitle")}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-black/60">{t(failed ? "art.failed" : "art.emptyBody")}</p>
              <button type="button" onClick={() => show(ALL)} className="mt-6 flex h-12 items-center justify-center rounded-2xl bg-black px-6 text-sm font-semibold text-white transition active:scale-95 hover:bg-neutral-800">{t("title")}</button>
            </div>
          ) : null}
        </div>
      </ColoringShelf>
      {sheet}
    </>
  );
}
