"use client";

import { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Download, Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { DownloadingIcon, PrintingIcon } from "@/components/making-icons";
import { localizeHref, type Locale } from "@/i18n/config";
import { useRouter } from "@/i18n/navigation";

import { BottomNav, CollectionsGrid, announceDownload, downloadTemplate, filterChipClass, printTemplate, type Template, MasonryColumns, TemplateCard, TemplateTopBar, mapPublishedTemplate, tabRoute, useTemplateInteractions, useUnderReview, withPlanTile } from "@/components/craft-app";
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
  const button = "flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60";

  return (
    <li className="flex gap-3 rounded-2xl bg-[#f5f4f1] p-2.5">
      <Link prefetch={false} href={`/t/${template.slug}`} aria-label={t("openNamed", { name: template.name })} className="relative block aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl bg-[#e6e2dc]">
        {image ? <Image src={image} alt="" fill sizes="80px" className="object-cover" /> : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          <Link prefetch={false} href={`/t/${template.slug}`} className="line-clamp-2 text-sm font-semibold leading-snug">{template.name}</Link>
          <p className="mt-0.5 text-xs text-black/55">{t("downloadedOn", { date: downloadedOn(downloadedAt, locale) })}</p>
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={Boolean(busy)} aria-busy={busy === "download"} onClick={() => void run("download")} className={`${button} bg-black text-white`}>
            {busy === "download" ? <DownloadingIcon className="h-4 w-4" /> : <Download className="h-4 w-4" aria-hidden="true" />}{tCommon("download")}
          </button>
          <button type="button" disabled={Boolean(busy)} aria-busy={busy === "print"} onClick={() => void run("print")} className={`${button} bg-white text-black`}>
            {busy === "print" ? <PrintingIcon className="h-4 w-4" /> : <Printer className="h-4 w-4" aria-hidden="true" />}{tCommon("print")}
          </button>
        </div>
      </div>
    </li>
  );
}

/** Collections and liked crafts on one page. The toggle switches between them without loading a new page. */
export function SavedScreen({ liked: publishedLiked, downloads, subscribed, initialTab }: { liked: PublishedTemplate[]; downloads: DownloadedCraft[]; subscribed: boolean; initialTab: SavedTab }) {
  const router = useRouter();
  const t = useTranslations("saved");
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

  return (
    <main className="fixed inset-0 w-screen max-w-none overflow-y-auto bg-[#f4f3f0] text-black">
      {/* The same bar as the main pages: on phones it is empty (the bottom navigation does its job), on wide screens it has the logo, search and buttons. */}
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab="profile" />
      </div>
      <div className="min-h-dvh w-screen max-w-none bg-white px-3 pb-28 md:px-4 lg:px-5">
        <h1 className="sr-only">{t("metaTitle")}</h1>
        {/* The two sides as tags, the same ones as the filters on the home page: the one showing is filled. */}
        <div role="tablist" aria-label={t("tabsLabel")} className="-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none]">
          {tabs.map(({ id, label, count }) => (
            <button key={id} type="button" role="tab" id={`saved-tab-${id}`} aria-selected={tab === id} aria-controls="saved-panel" onClick={() => choose(id)} className={filterChipClass(tab === id)}>
              {label}
              <span className="text-sm font-normal tabular-nums opacity-70">{count}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id="saved-panel" aria-labelledby={`saved-tab-${tab}`} className="mt-4">
          {tab === "saved" ? <CollectionsGrid interactions={interactions} /> : tab === "downloads" ? (downloads.length ? (
            <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {downloads.map(({ template, downloadedAt }) => <DownloadedRow key={template.id} template={mapPublishedTemplate(template)} downloadedAt={downloadedAt} subscribed={subscribed} />)}
            </ul>
          ) : (
            <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
              <p className="text-sm font-medium text-black/60">{t("noDownloadsTitle")}</p>
              <p className="mt-1 text-xs text-black/55">{t("noDownloadsBody")}</p>
            </div>
          )) : likedCrafts.length ? (
            <MasonryColumns items={withPlanTile(likedCrafts.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} statusIcon="like" onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed || underReview, likedCrafts)} />
          ) : (
            <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
              <p className="text-sm font-medium text-black/60">{t("noLikedTitle")}</p>
              <p className="mt-1 text-xs text-black/55">{t("noLikedBody")}</p>
            </div>
          )}
        </div>
      </div>
      <BottomNav subscribed={subscribed} active="profile" onChange={(next) => router.push(tabRoute(next))} />
    </main>
  );
}
