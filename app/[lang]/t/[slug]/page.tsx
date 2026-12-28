import { localized } from "@/lib/content/server";
import { ROBOTS, SITE_NAME, pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { permanentRedirect, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { TemplateDetailClient } from "@/app/[lang]/templates/[slug]/template-detail-client";
import { getSessionUser } from "@/lib/auth/session";
import { canUserAddTemplates, isTemplateAdmin } from "@/lib/auth/permissions";
import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCachedTemplateContent, getCachedTemplateSlugById } from "@/lib/templates/cached";
import { getColoring } from "@/lib/templates/coloring";
import { colorsAddress, type CraftColoring } from "@/lib/templates/coloring-shared";
import { getSheetPreviews } from "@/lib/templates/previews";
import { resolveSlugRedirect } from "@/lib/templates/repository";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const content = UUID_PATTERN.test(slug) ? null : await localized(getCachedTemplateContent(slug));
  if (!content) return { robots: { index: false, follow: false } };

  const { template } = content;
  // Meta fields win when the author wrote them; otherwise fall back to the title and short description.
  const title = template.metaTitle || `${template.title} | ${SITE_NAME}`;
  const description = template.metaDescription || template.shortDescription || (await getTranslations("pages"))("templateDescription", { title: template.title, category: template.category.name.toLowerCase() });
  // The craft's own picture leads the share card.
  return { ...pageMeta({ absoluteTitle: title, description, path: `/t/${template.slug}`, image: template.thumbnailUrl, type: "article", locale: await getLocale() }), robots: ROBOTS };
}

export default async function TemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Old id-based links (/t/<uuid>) move permanently to the template's current slug URL.
  if (UUID_PATTERN.test(slug)) {
    const currentSlug = await getCachedTemplateSlugById(slug).catch(() => null);
    if (currentSlug) permanentRedirect(await localHref(`/t/${currentSlug}`));
    redirect(await localHref("/"));
  }

  // Content and account checks are independent; only related content needs the template first.
  const contentPromise = localized(getCachedTemplateContent(slug));
  const accountPromise = (async () => {
    const supabase = await createSupabaseAuthServerClient();
    const user = await getSessionUser(supabase);
    // Whether they have filled in their profile (who they are, their children). It is never required: the page only
    // offers it, after a download.
    const [profileDone, subscribed] = await Promise.all([
      user ? isOnboardingCompleted(supabase, user.id).catch(() => true) : true,
      user ? hasActiveSubscription(supabase, user.id).catch(() => false) : false,
    ]);
    return { user, profileDone, subscribed };
  })();
  const [content, { user, profileDone, subscribed }] = await Promise.all([contentPromise, accountPromise]);
  if (!content) {
    // An old link from before the slug was changed moves permanently to the current one.
    const currentSlug = await resolveSlugRedirect("template", slug);
    if (currentSlug) permanentRedirect(await localHref(`/t/${currentSlug}`));
    // Drafted or deleted templates are no longer published, so visitors go back to the homepage.
    redirect(await localHref("/"));
  }
  const { template, categoryTrail } = content;
  const [previews, drawings] = await Promise.all([getSheetPreviews(template.id), getColoring(template.id)]);
  // As in the tool itself (lib/templates/coloring-access.ts): admins may open paid ones too.
  const coloring: CraftColoring | null = drawings && {
    access: template.isFree || subscribed || isTemplateAdmin(user) ? "open" : "plan",
    pages: drawings.pages.map(({ page, width, height }) => ({ page, width, height, picture: colorsAddress(template.id, drawings, page) })),
  };

  return <TemplateDetailClient coloring={coloring} previews={previews} subscribed={subscribed} signedIn={Boolean(user)} askProfile={Boolean(user) && !profileDone} canAddTemplates={canUserAddTemplates(user)} initialTemplate={template} categoryTrail={categoryTrail} />;
}
