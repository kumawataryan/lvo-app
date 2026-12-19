"use client";

import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";
import { Gift } from "lucide-react";
import { useTranslations } from "next-intl";

import { BackButton } from "@/components/back-button";
import { BottomNav, MasonryColumns, TemplateCard, TemplateTopBar, mapPublishedTemplate, tabRoute, useTemplateInteractions, useUnderReview, withPlanTile } from "@/components/craft-app";
// INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
// import { INVITE_BONUS } from "@/lib/invites/shared";
import type { PublishedTemplate } from "@/lib/templates/types";

/** A friend's collection: the same cards as anywhere else, so saving, opening and downloading work as usual. */
export function SharedCollectionScreen({ slug, name, templates: publishedTemplates, signedIn, subscribed }: { slug: string; name: string; templates: PublishedTemplate[]; signedIn: boolean; subscribed: boolean }) {
  const router = useRouter();
  const t = useTranslations("collections");
  const underReview = useUnderReview();
  const interactions = useTemplateInteractions();
  const templates = publishedTemplates.map(mapPublishedTemplate);
  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <div className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
        <div className="hidden min-[1033px]:block">
          <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} alwaysShowNav leading={<BackButton label={t("backToHome")} onClick={() => router.push("/")} />} />
        </div>
        <div className="h-3 min-[1033px]:hidden" />
      </div>
      <div className="min-h-dvh w-full bg-white px-3 pb-28 md:px-4 lg:px-5 min-[1033px]:pb-8">
        <header className="pt-1">
          <p className="text-xs font-medium text-black/55 min-[1033px]:text-sm">{t("sharedWithYou")}</p>
          <h1 className="mt-0.5 break-words text-2xl font-semibold leading-tight tracking-tight min-[1033px]:text-3xl">{name}</h1>
          <p className="mt-0.5 text-sm text-black/60">{t("sharedCount", { count: templates.length })}</p>
        </header>
        {signedIn ? null : (
          <Link prefetch={false} href={`/login?next=${encodeURIComponent(`/c/${slug}`)}`} className="mt-4 flex items-center gap-3 rounded-2xl bg-brand p-4 text-white transition active:scale-[0.98] min-[1033px]:max-w-lg">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20"><Gift className="h-5 w-5" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold leading-tight">{t("joinFree")}</span>
              {/* INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back. */}
              {/* <span className="mt-0.5 block text-xs text-white/90">You and your friend each get {INVITE_BONUS} extra downloads.</span> */}
            </span>
            <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-brand">{t("join")}</span>
          </Link>
        )}
        {templates.length ? (
          <MasonryColumns className="mt-5" items={withPlanTile(templates.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed || underReview, templates)} />
        ) : <p className="py-20 text-center text-sm text-black/60">{t("sharedEmpty")}</p>}
      </div>
      <BottomNav subscribed={subscribed} active="templates" onChange={(tab) => router.push(tabRoute(tab))} />
    </main>
  );
}
