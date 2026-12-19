"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";

import { MasonryColumns, withPlanTile, TemplateCard, TemplateTopBar, mapPublishedTemplate, tabRoute, useTemplateInteractions, useUnderReview } from "@/components/craft-app";
import type { TemplateTag } from "@/lib/templates/repository";
import type { PublishedTemplate } from "@/lib/templates/types";

export function TagDetailScreen({ tag, publishedTemplates, subscribed, page, total, pageSize }: { tag: TemplateTag; publishedTemplates: PublishedTemplate[]; subscribed: boolean; page: number; total: number; pageSize: number }) {
  const t = useTranslations("pages");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const underReview = useUnderReview();
  const templates = publishedTemplates.map(mapPublishedTemplate);
  const interactions = useTemplateInteractions();
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);

  return (
    <main className="fixed inset-0 flex w-screen max-w-none flex-col bg-white text-black">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => router.push(tabRoute(tab))} />
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-full px-4 pb-16 pt-2 md:px-5 lg:px-6">
        {templates.length ? <MasonryColumns items={withPlanTile(templates.map((template, index) => ({ key: template.id, node: <TemplateCard template={template} eager={index < 4} lead={index < 2} onOpenDetail={() => router.push(`/t/${template.slug}`)} interactions={interactions} subscribed={subscribed} /> })), subscribed || underReview, templates)} /> : <div className="rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center text-sm text-black/55">{t("tagEmpty")}</div>}

        {totalPages > 1 ? <nav aria-label={t("tagPages")} className="mt-8 flex items-center justify-between gap-3">
          {page > 1 ? <Link prefetch={false} href={`/tags/${tag.slug}?page=${page - 1}`} className="rounded-xl bg-[#f2f2f2] px-4 py-2.5 text-sm font-semibold">{t("previous")}</Link> : <span />}
          <span className="text-xs text-black/55">{t("pageOf", { page, total: totalPages })}</span>
          {page < totalPages ? <Link prefetch={false} href={`/tags/${tag.slug}?page=${page + 1}`} className="rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white">{tCommon("next")}</Link> : <span />}
        </nav> : null}
        </div>
      </div>
    </main>
  );
}
