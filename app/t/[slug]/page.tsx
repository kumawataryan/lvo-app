import type { Metadata } from "next";
import { permanentRedirect, redirect } from "next/navigation";

import { TemplateDetailClient } from "@/app/templates/[slug]/template-detail-client";
import { getSessionUser } from "@/lib/auth/session";
import { canUserAddTemplates } from "@/lib/auth/permissions";
import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCachedTemplateContent, getCachedTemplateSlugById } from "@/lib/templates/cached";
import { resolveSlugRedirect } from "@/lib/templates/repository";

export const dynamic = "force-dynamic";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SITE_NAME = "Lovely Vibes Only Craft Library";
// Set NEXT_PUBLIC_SITE_URL (e.g. https://your-domain.com) so canonical and social links are absolute.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const content = UUID_PATTERN.test(slug) ? null : await getCachedTemplateContent(slug);
  if (!content) return { robots: { index: false, follow: false } };

  const { template } = content;
  // Meta fields win when the author wrote them; otherwise fall back to the title and short description.
  const title = template.metaTitle || `${template.title} | ${SITE_NAME}`;
  const description = template.metaDescription || template.shortDescription || `${template.title}: a ${template.category.name.toLowerCase()} template with clear, easy steps.`;
  const url = SITE_URL ? `${SITE_URL}/t/${template.slug}` : undefined;
  const image = template.thumbnailUrl?.startsWith("http") ? template.thumbnailUrl : undefined;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      title,
      description,
      type: "article",
      siteName: SITE_NAME,
      url,
      images: image ? [image] : undefined,
    },
  };
}

export default async function TemplatePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Old id-based links (/t/<uuid>) move permanently to the template's current slug URL.
  if (UUID_PATTERN.test(slug)) {
    const currentSlug = await getCachedTemplateSlugById(slug).catch(() => null);
    if (currentSlug) permanentRedirect(`/t/${currentSlug}`);
    redirect("/");
  }

  // Content and account checks are independent; only related content needs the template first.
  const contentPromise = getCachedTemplateContent(slug);
  const accountPromise = (async () => {
    const supabase = await createSupabaseAuthServerClient();
    const user = await getSessionUser(supabase);
    // Only the "is onboarding done" flag is needed here, not the whole family profile.
    const [onboardingCompleted, subscribed] = await Promise.all([
      user ? isOnboardingCompleted(supabase, user.id).catch(() => true) : true,
      user ? hasActiveSubscription(supabase, user.id).catch(() => false) : false,
    ]);
    return { user, onboardingCompleted, subscribed };
  })();
  const [content, { user, onboardingCompleted, subscribed }] = await Promise.all([contentPromise, accountPromise]);
  if (!content) {
    // An old link from before the slug was changed moves permanently to the current one.
    const currentSlug = await resolveSlugRedirect("template", slug);
    if (currentSlug) permanentRedirect(`/t/${currentSlug}`);
    // Drafted or deleted templates are no longer published, so visitors go back to the homepage.
    redirect("/");
  }
  if (user && !onboardingCompleted) redirect("/onboarding");
  const { template, categoryTrail } = content;

  return <TemplateDetailClient subscribed={subscribed} signedIn={Boolean(user)} canAddTemplates={canUserAddTemplates(user)} initialTemplate={template} categoryTrail={categoryTrail} />;
}
