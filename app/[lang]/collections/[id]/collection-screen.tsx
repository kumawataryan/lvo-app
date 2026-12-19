"use client";

import { Bookmark, Folder, LoaderCircle, Pencil, Share2, Trash2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { KidAvatar } from "@/components/kid-avatar";
import { BottomNav, MasonryColumns, withPlanTile, TemplateTopBar, TemplateCard, mapPublishedTemplate, tabRoute, useTemplateInteractions, useUnderReview } from "@/components/craft-app";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ShareCollectionSheet, type CollectionLink } from "@/components/share-collection-sheet";
import { loadSupabase } from "@/lib/supabase/lazy";
import type { PublishedTemplate } from "@/lib/templates/types";
import { BackButton } from "@/components/back-button";

type CollectionInfo = { id: string; name: string; childAvatar: string | null };

const actionButton = "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2] text-black transition active:scale-95 min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-2xl";

export function CollectionScreen({ collection, publicName, share, templates: publishedTemplates, subscribed }: { collection: CollectionInfo; /** The name friends see: a child's collection never shows the child's name. */ publicName: string; share: CollectionLink | null; templates: PublishedTemplate[]; subscribed: boolean }) {
  const router = useRouter();
  const t = useTranslations("collections");
  const tCommon = useTranslations("common");
  const underReview = useUnderReview();
  const templates = publishedTemplates.map(mapPublishedTemplate);
  const interactions = useTemplateInteractions();
  const [collectionName, setCollectionName] = useState(collection.name);
  const [link, setLink] = useState(share);
  const [shareOpen, setShareOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(collection.name);
  const [renaming, setRenaming] = useState(false);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const renameCollection = async () => {
    const name = renameValue.trim();
    if (!name) {
      setRenameError(t("enterName"));
      return;
    }
    setRenaming(true);
    setRenameError(null);
    const response = await fetch(`/api/collections/${collection.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const result = await response.json().catch(() => ({}));
    setRenaming(false);
    if (!response.ok) {
      setRenameError(result.error ?? t("renameFailed"));
      return;
    }
    setCollectionName(result.collection.name);
    setLink((current) => (current ? { ...current, name: result.collection.name } : null));
    setRenameOpen(false);
    router.refresh();
  };

  const deleteCollection = async () => {
    setDeleting(true);
    setDeleteError(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc("delete_template_collection", { collection_id_input: collection.id });
    if (error) {
      setDeleting(false);
      setDeleteError(t("deleteFailed"));
      return;
    }
    router.replace("/profile");
    router.refresh();
  };

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        {/* Wide screens: the bar with the back button and the nav. Phones and tablets: nothing up here, the bottom navigation does that job. */}
        <div className="hidden min-[1033px]:block">
          <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} alwaysShowNav leading={<BackButton label={t("backToSaved")} onClick={() => router.push("/saved")} />} />
        </div>
        <div className="h-3 min-[1033px]:hidden" />
      </div>
      <div className="min-h-dvh w-full bg-white px-3 pb-28 md:px-4 lg:px-5 min-[1033px]:pb-8">
        {/* One row: what this collection is on the left, what can be done with it on the right. */}
        <header className="flex items-center gap-3 pt-1 min-[1033px]:gap-4">
          {collection.childAvatar ? <KidAvatar avatar={collection.childAvatar} size={56} className="!h-11 !w-11 min-[1033px]:!h-14 min-[1033px]:!w-14" /> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f2f2f2] min-[1033px]:h-14 min-[1033px]:w-14"><Folder className="h-5 w-5 text-black/55 min-[1033px]:h-6 min-[1033px]:w-6" /></span>}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight tracking-tight min-[1033px]:text-3xl">{collectionName}</h1>
            <p className="mt-0.5 text-xs text-black/55 min-[1033px]:text-sm">{t("savedCount", { count: templates.length })}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            {templates.length || link ? <button type="button" aria-haspopup="dialog" aria-label={t("shareNamed", { name: collectionName })} title={link ? t("sharedByLink") : tCommon("share")} onClick={() => setShareOpen(true)} className={`${actionButton} ${link ? "!bg-brand !text-white" : ""}`}><Share2 className="h-4 w-4" /></button> : null}
            {!collection.childAvatar ? <button type="button" aria-label={t("renameNamed", { name: collectionName })} title={t("rename")} onClick={() => { setRenameValue(collectionName); setRenameError(null); setRenameOpen(true); }} className={actionButton}><Pencil className="h-4 w-4" /></button> : null}
            {/* A child's collection can only be emptied, so with nothing in it there is nothing to do. */}
            {!collection.childAvatar || templates.length ? <button type="button" aria-label={collection.childAvatar ? t("removeAllNamed", { name: collectionName }) : t("deleteNamed", { name: collectionName })} title={collection.childAvatar ? t("removeAll") : tCommon("delete")} onClick={() => { setDeleteError(null); setDeleteOpen(true); }} className={`${actionButton} hover:bg-red-50 hover:text-red-600`}><Trash2 className="h-4 w-4" /></button> : null}
          </div>
        </header>

        {templates.length ? <MasonryColumns className="mt-5" items={withPlanTile(templates.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} statusIcon="save" onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed || underReview, templates)} /> : (
          <div className="mx-auto flex min-h-[50dvh] max-w-xs flex-col items-center justify-center text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f2f2f2]"><Bookmark className="h-6 w-6 text-black/55" /></span>
            <h2 className="mt-5 text-lg font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-black/60">{t("emptyBody", { name: collectionName })}</p>
            <button type="button" onClick={() => router.push("/")} className="mt-6 flex h-12 items-center justify-center rounded-2xl bg-black px-6 text-sm font-semibold text-white transition active:scale-95 hover:bg-neutral-800">{t("browseCrafts")}</button>
          </div>
        )}
      </div>

      <BottomNav subscribed={subscribed} active="profile" onChange={(tab) => router.push(tabRoute(tab))} />

      {shareOpen ? <ShareCollectionSheet collectionId={collection.id} publicName={collection.childAvatar ? publicName : collectionName} link={link} onLinkChange={setLink} onClose={() => setShareOpen(false)} /> : null}

      {renameOpen ? <Drawer open onOpenChange={(open) => { if (!open && !renaming) setRenameOpen(false); }}>
        <DrawerContent>
          <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15" />
          <DrawerTitle className="text-xl font-semibold tracking-tight">{t("renameTitle")}</DrawerTitle>
          <DrawerDescription className="sr-only">{t("renameDescription")}</DrawerDescription>
          <input autoFocus maxLength={60} value={renameValue} onChange={(event) => { setRenameValue(event.target.value); setRenameError(null); }} onKeyDown={(event) => { if (event.key === "Enter" && !renaming) void renameCollection(); }} aria-label={t("nameLabel")} className="mt-5 h-13 w-full rounded-xl bg-[#f2f2f2] px-4 text-base outline-none ring-black/10 transition focus:ring-2" />
          {renameError ? <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{renameError}</p> : null}
          <button type="button" disabled={renaming || !renameValue.trim() || renameValue.trim() === collectionName} onClick={() => void renameCollection()} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.99] disabled:bg-black/15">{renaming ? <><LoaderCircle className="h-4 w-4 animate-spin" /> {tCommon("saving")}</> : tCommon("save")}</button>
          <button type="button" disabled={renaming} onClick={() => setRenameOpen(false)} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">{tCommon("cancel")}</button>
        </DrawerContent>
      </Drawer> : null}

      {deleteOpen ? <Drawer open onOpenChange={(open) => { if (!open && !deleting) setDeleteOpen(false); }}>
        <DrawerContent>
          <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15" />
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></div>
          <DrawerTitle className="mt-5 text-xl font-semibold tracking-tight">{collection.childAvatar ? t("removeAllTitle") : t("deleteTitle")}</DrawerTitle>
          <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">{collection.childAvatar ? t("removeAllBody", { name: collectionName }) : t("deleteBody", { name: collectionName })}</DrawerDescription>
          {deleteError ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{deleteError}</p> : null}
          <button type="button" disabled={deleting} onClick={() => void deleteCollection()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50">{deleting ? <><LoaderCircle className="h-4 w-4 animate-spin" /> {t("removing")}</> : collection.childAvatar ? t("removeAll") : tCommon("delete")}</button>
          <button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">{tCommon("cancel")}</button>
        </DrawerContent>
      </Drawer> : null}
    </main>
  );
}
