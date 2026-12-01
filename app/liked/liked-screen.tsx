"use client";

import { ArrowLeft, Heart } from "lucide-react";
import { useRouter } from "next/navigation";

import { MasonryColumns, TemplateCard, TemplateTopBar, mapPublishedTemplate, useTemplateInteractions } from "@/components/craft-app";
import type { PublishedTemplate } from "@/lib/templates/types";

export function LikedScreen({ templates: publishedTemplates, subscribed }: { templates: PublishedTemplate[]; subscribed: boolean }) {
  const router = useRouter();
  const templates = publishedTemplates.map(mapPublishedTemplate);
  const interactions = useTemplateInteractions();

  return (
    <main className="fixed inset-0 w-screen max-w-none overflow-y-auto bg-[#f4f3f0] text-black">
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} alwaysShowNav leading={<button type="button" aria-label="Back to profile" onClick={() => router.push("/profile")} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#f2f2f2] transition active:scale-95 hover:bg-[#e9e9e9]"><ArrowLeft className="h-5 w-5" /></button>} />
      </div>
      <div className="min-h-dvh w-screen max-w-none bg-white px-3 pb-8 md:px-4 lg:px-5">

        <div className="w-full">
        <section className="mt-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f2f2f2] text-red-500"><Heart className="h-6 w-6" fill="currentColor" /></span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">Liked</h1>
          <p className="mt-1 text-sm text-black/40">{templates.length} {templates.length === 1 ? "template" : "templates"}</p>
        </section>

        {templates.length ? <MasonryColumns className="mt-7" items={templates.map((template) => ({ key: template.id, node: <TemplateCard template={template} statusIcon="like" onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> }))} /> : <div className="mt-8 rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center text-sm text-black/45">No liked templates</div>}
        </div>
      </div>
    </main>
  );
}
