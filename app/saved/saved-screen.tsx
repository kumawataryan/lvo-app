"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { BottomNav, CollectionsGrid, filterChipClass, MasonryColumns, TemplateCard, TemplateTopBar, mapPublishedTemplate, tabRoute, useTemplateInteractions, withPlanTile } from "@/components/craft-app";
import type { PublishedTemplate } from "@/lib/templates/types";

type SavedTab = "saved" | "liked";

/** Collections and liked crafts on one page. The toggle switches between them without loading a new page. */
export function SavedScreen({ liked: publishedLiked, subscribed, initialTab }: { liked: PublishedTemplate[]; subscribed: boolean; initialTab: SavedTab }) {
  const router = useRouter();
  const interactions = useTemplateInteractions();
  const [tab, setTab] = useState<SavedTab>(initialTab);
  const likedCrafts = publishedLiked.map(mapPublishedTemplate);
  const collectionCount = interactions.collections.filter((collection) => collection.templateIds.length > 0).length;

  const choose = (next: SavedTab) => {
    setTab(next);
    // The address follows the toggle, so a refresh or a shared link opens the same side.
    window.history.replaceState(null, "", next === "liked" ? "/saved?tab=liked" : "/saved");
  };
  const tabs: Array<{ id: SavedTab; label: string; count: number }> = [
    { id: "saved", label: "Saved", count: collectionCount },
    { id: "liked", label: "Liked", count: likedCrafts.length },
  ];

  return (
    <main className="fixed inset-0 w-screen max-w-none overflow-y-auto bg-[#f4f3f0] text-black">
      {/* The same bar as the main pages: on phones it is empty (the bottom navigation does its job), on wide screens it has the logo, search and buttons. */}
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab="profile" />
      </div>
      <div className="min-h-dvh w-screen max-w-none bg-white px-3 pb-28 md:px-4 lg:px-5">
        <h1 className="sr-only">Saved and liked crafts</h1>
        {/* The two sides as tags, the same ones as the filters on the home page: the one showing is filled. */}
        <div role="tablist" aria-label="Saved or liked" className="flex gap-2">
          {tabs.map(({ id, label, count }) => (
            <button key={id} type="button" role="tab" id={`saved-tab-${id}`} aria-selected={tab === id} aria-controls="saved-panel" onClick={() => choose(id)} className={filterChipClass(tab === id)}>
              {label}
              <span className="text-sm font-normal tabular-nums opacity-70">{count}</span>
            </button>
          ))}
        </div>

        <div role="tabpanel" id="saved-panel" aria-labelledby={`saved-tab-${tab}`} className="mt-4">
          {tab === "saved" ? <CollectionsGrid interactions={interactions} /> : likedCrafts.length ? (
            <MasonryColumns items={withPlanTile(likedCrafts.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} statusIcon="like" onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed)} />
          ) : (
            <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
              <p className="text-sm font-medium text-black/60">No liked crafts yet</p>
              <p className="mt-1 text-xs text-black/55">Tap the heart on a craft to keep it here.</p>
            </div>
          )}
        </div>
      </div>
      <BottomNav subscribed={subscribed} active="profile" onChange={(next) => router.push(tabRoute(next))} />
    </main>
  );
}
