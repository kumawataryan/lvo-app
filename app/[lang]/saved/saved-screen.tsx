"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Download, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { AccountPage } from "@/components/account-page";
import { DownloadingIcon, PrintingIcon } from "@/components/making-icons";
import { localizeHref, type Locale } from "@/i18n/config";
import { useRouter } from "@/i18n/navigation";

import { BottomNav, CollectionsGrid, announceDownload, downloadTemplate, printTemplate, type Template, MasonryColumns, TemplateCard, mapPublishedTemplate, tabRoute, useTemplateInteractions, useUnderReview, withPlanTile } from "@/components/craft-app";
import { openDownloadLimit } from "@/lib/downloads/quota-client";
import type { PublishedTemplate } from "@/lib/templates/types";

type SavedTab = "saved" | "liked" | "downloads";
type DownloadedCraft = { template: PublishedTemplate; downloadedAt: string };

const downloadedOn = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

/**
 * One craft the person downloaded before, with both things they can do with it again: download and print.
 * Getting a craft again does not use one of the day's free downloads (the server knows they already have it).
 */
function DownloadedRow({ template, downloadedAt, subscribed }: { template: Template; downloadedAt: string; subscribed: boolean }) {
  const t = useTranslations("saved");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [busy, setBusy] = useState<"download" | "print" | null>(null);
  const image = template.thumbnailUrl ?? template.galleryImages[0];
  // Paid crafts need a plan, also to get them again.
  const locked = !subscribed && !template.isFree;

  const run = async (action: "download" | "print") => {
    if (busy) return;
    if (locked) { openDownloadLimit("paid"); return; }
    setBusy(action);
    try {
      const outcome = action === "download" ? await downloadTemplate(template) : await printTemplate(template);
      if (outcome === "limit") openDownloadLimit("limit");
      else if (outcome && action === "download") announceDownload(template, subscribed);
    } finally {
      setBusy(null);
    }
  };
  const button = "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-black transition hover:bg-black hover:text-white active:scale-95 disabled:opacity-60";

  // One plain line: the craft, when it was downloaded, and the two things to do with it as small buttons.
  return (
    <li className="flex items-center gap-3 py-3">
      <Link prefetch={false} href={`/t/${template.slug}`} aria-hidden="true" tabIndex={-1} className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#e6e2dc]">
        {image ? <Image src={image} alt="" fill sizes="48px" className="object-cover" /> : null}
      </Link>
      <div className="min-w-0 flex-1">
        <Link prefetch={false} href={`/t/${template.slug}`} aria-label={t("openNamed", { name: template.name })} className="block truncate text-sm font-semibold">{template.name}</Link>
        <p className="mt-0.5 truncate text-xs text-black/55">{t("downloadedOn", { date: downloadedOn(downloadedAt, locale) })}</p>
      </div>
      <button type="button" disabled={Boolean(busy)} aria-busy={busy === "download"} aria-label={tCommon("download")} title={tCommon("download")} onClick={() => void run("download")} className={button}>
        {busy === "download" ? <DownloadingIcon className="h-4 w-4" /> : <Download className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button type="button" disabled={Boolean(busy)} aria-busy={busy === "print"} aria-label={tCommon("print")} title={tCommon("print")} onClick={() => void run("print")} className={button}>
        {busy === "print" ? <PrintingIcon className="h-4 w-4" /> : <Printer className="h-4 w-4" aria-hidden="true" />}
      </button>
    </li>
  );
}

// The three sides as tags, in the colours of the filters on the home page: the one showing is filled with the brand colour.
const tabClass = "flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-4 text-[15px] font-semibold leading-none tracking-tight transition active:scale-95";
const tabOn = "bg-brand text-white";
const tabOff = "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]";

/** Collections, liked crafts and downloads on one page, framed like the other pages of the profile. The toggle switches between them without loading a new page. */
export function SavedScreen({ liked: publishedLiked, downloads, subscribed, initialTab }: { liked: PublishedTemplate[]; downloads: DownloadedCraft[]; subscribed: boolean; initialTab: SavedTab }) {
  const router = useRouter();
  const t = useTranslations("saved");
  const tCommon = useTranslations("common");
  const locale = useLocale() as Locale;
  const underReview = useUnderReview();
  const interactions = useTemplateInteractions();
  const [tab, setTab] = useState<SavedTab>(initialTab);
  const likedCrafts = publishedLiked.map(mapPublishedTemplate);
  const collectionCount = interactions.collections.filter((collection) => collection.templateIds.length > 0).length;

  const choose = (next: SavedTab) => {
    setTab(next);
    // The address follows the toggle, so a refresh or a shared link opens the same side.
    window.history.replaceState(null, "", localizeHref(next === "saved" ? "/saved" : `/saved?tab=${next}`, locale));
  };
  const tabs: Array<{ id: SavedTab; label: string; count: number }> = [
    { id: "saved", label: t("tabSaved"), count: collectionCount },
    { id: "liked", label: t("tabLiked"), count: likedCrafts.length },
    { id: "downloads", label: t("tabDownloads"), count: downloads.length },
  ];

  // What the side showing holds: the line under the title, above the tags. Always there, so the tags never jump.
  const intro = tab === "saved" ? t("introSaved") : tab === "liked" ? t("noLikedBody") : t("noDownloadsBody");

  return (
    <>
      {/* The same frame as the other pages of the profile: the way back, the title, then the three sides. */}
      <AccountPage backLabel={tCommon("back")} title={t("metaTitle")} intro={intro} bottomNav>
        <div role="tablist" aria-label={t("tabsLabel")} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] min-[1033px]:mx-0 min-[1033px]:px-0">
          {tabs.map(({ id, label, count }) => (
            <button key={id} type="button" role="tab" id={`saved-tab-${id}`} aria-selected={tab === id} aria-controls="saved-panel" onClick={() => choose(id)} className={`${tabClass} ${tab === id ? tabOn : tabOff}`}>
              {label}
              <span className={`text-[13px] font-medium tabular-nums leading-none ${tab === id ? "text-white/75" : "text-black/45"}`}>{count}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id="saved-panel" aria-labelledby={`saved-tab-${tab}`} className="mt-4">
          {tab === "saved" ? <CollectionsGrid interactions={interactions} /> : tab === "downloads" ? (downloads.length ? (
            <ul className="divide-y divide-black/[0.07] rounded-2xl bg-[#f2f2f2] px-4">
              {downloads.map(({ template, downloadedAt }) => <DownloadedRow key={template.id} template={mapPublishedTemplate(template)} downloadedAt={downloadedAt} subscribed={subscribed} />)}
            </ul>
          ) : (
            <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
              <p className="text-sm font-medium text-black/60">{t("noDownloadsTitle")}</p>
            </div>
          )) : likedCrafts.length ? (
            <MasonryColumns narrow items={withPlanTile(likedCrafts.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} statusIcon="like" onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed || underReview, likedCrafts)} />
          ) : (
            <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
              <p className="text-sm font-medium text-black/60">{t("noLikedTitle")}</p>
            </div>
          )}
        </div>
        {/* Room for the bottom navigation on phones. */}
        <div aria-hidden="true" className="h-16 min-[1033px]:hidden" />
      </AccountPage>
      <BottomNav subscribed={subscribed} active="profile" onChange={(next) => router.push(tabRoute(next))} />
    </>
  );
}
