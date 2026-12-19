import { localized } from "@/lib/content/server";
import { permanentRedirect, redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { getPublishedTemplateBySlug, resolveSlugRedirect } from "@/lib/templates/repository";

export const dynamic = "force-dynamic";

export default async function LegacyTemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = await localized(getPublishedTemplateBySlug(slug)).catch(() => null);
  if (!template) {
    const currentSlug = await resolveSlugRedirect("template", slug);
    if (currentSlug) permanentRedirect(await localHref(`/t/${currentSlug}`));
    redirect(await localHref("/"));
  }
  permanentRedirect(await localHref(`/t/${template.slug}`));
}
