import { permanentRedirect, redirect } from "next/navigation";

import { getPublishedTemplateBySlug, resolveSlugRedirect } from "@/lib/templates/repository";

export const dynamic = "force-dynamic";

export default async function LegacyTemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = await getPublishedTemplateBySlug(slug).catch(() => null);
  if (!template) {
    const currentSlug = await resolveSlugRedirect("template", slug);
    if (currentSlug) permanentRedirect(`/t/${currentSlug}`);
    redirect("/");
  }
  permanentRedirect(`/t/${template.slug}`);
}
