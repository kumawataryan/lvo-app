import { localized } from "@/lib/content/server";
import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { CategoryDetailScreen } from "@/components/craft-app";
import { canUserAddTemplates } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCachedCategoryPage, getCachedCategoryTrail, getColorOnline, getFirstPage } from "@/lib/templates/cached";
import { categoryCopy } from "@/lib/templates/category-copy";
import { categoryPath, categorySegment } from "@/lib/templates/category-path";
import { resolveSlugRedirect } from "@/lib/templates/repository";
import { ALL_TEMPLATE_CATEGORIES } from "@/lib/templates/types";

export const dynamic = "force-dynamic";

// The category (or the subcategory in the address) names the page. Its data is already cached, so this adds no query.
export async function generateMetadata({ params }: { params: Promise<{ slug: string; type?: string[] }> }): Promise<Metadata> {
  const { slug, type: [segment] = [] } = await params;
  const page = isSupabaseConfigured() ? await localized(getCachedCategoryPage(slug)).catch(() => null) : null;
  if (!page) return {};
  const type = segment ? page.types.find((item) => categorySegment(slug, item.slug) === segment) : undefined;
  const { heading, subtext } = categoryCopy(type ?? page.category, await getTranslations("categoriesCopy"));
  return pageMeta({ title: heading, description: subtext || undefined, path: categoryPath(slug, type?.slug), locale: await getLocale() });
}

// The current address of a subcategory, or null if the slug isn't a visible one.
async function subcategoryPath(slug: string) {
  const page = await getCachedCategoryPage(slug);
  if (!page?.category.parentId) return null;
  const trail = await getCachedCategoryTrail(page.category.id);
  return trail?.parent ? categoryPath(trail.parent.slug, slug) : null;
}

// Where an unrecognised /categories/<slug>/<segment> lives now: the subcategory was moved, its main
// category's link changed, or its own link changed. Null when it can't be found.
async function movedSubcategoryPath(slug: string, segment: string) {
  for (const candidate of [`${slug}-${segment}`, segment]) {
    const path = await subcategoryPath(candidate);
    if (path) return path;
    const renamed = await resolveSlugRedirect("category", candidate);
    const renamedPath = renamed ? await subcategoryPath(renamed) : null;
    if (renamedPath) return renamedPath;
  }
  return null;
}

// /categories/diy and /categories/diy/paper. One route, so switching type needs no page change.
export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string; type?: string[] }>; searchParams: Promise<{ type?: string | string[] }> }) {
  const [{ slug, type: segments = [] }, { type: oldType }] = await Promise.all([params, searchParams]);
  if (segments.length > 1) notFound();
  const segment = segments[0];
  const fallbackCategory = ALL_TEMPLATE_CATEGORIES.find((category) => category.slug === slug);

  if (!isSupabaseConfigured()) {
    if (!fallbackCategory) notFound();
    return <CategoryDetailScreen category={fallbackCategory} types={[]} initialCategory={fallbackCategory.slug} initialPage={null} />;
  }

  const supabase = await createSupabaseAuthServerClient();
  const pagePromise = localized(getCachedCategoryPage(slug));
  const userPromise = getSessionUser(supabase);
  const subscribedPromise = userPromise
    .then((user) => (user ? hasActiveSubscription(supabase, user.id).catch(() => false) : false));
  // The signed-in person's children get their own filter chips. Failing to load them only leaves the chips out.
  const kidsPromise = userPromise
    .then((user) => (user ? getFamilyOnboarding(supabase, user.id).then((family) => family.kids.map(({ id, name, birthYear, avatar, gender }) => ({ id, name, birthYear, avatar, gender }))).catch(() => []) : []));
  const [data, subscribed, kids] = await Promise.all([pagePromise, subscribedPromise, kidsPromise]);

  const category = data?.category;
  if (!category) {
    // An old link from before the category's slug was changed moves permanently to the current one.
    const movedPath = segment ? await movedSubcategoryPath(slug, segment) : null;
    if (movedPath) permanentRedirect(await localHref(movedPath));
    const currentSlug = await resolveSlugRedirect("category", slug);
    if (currentSlug) permanentRedirect(await localHref(categoryPath(currentSlug)));
    // A catalog category that is now inactive or deleted goes back home; unknown slugs stay 404.
    if (fallbackCategory) redirect(await localHref("/"));
    notFound();
  }

  // Subcategories live under their main category: /categories/diy-paper → /categories/diy/paper.
  if (category.parentId) {
    const trail = await getCachedCategoryTrail(category.id);
    if (trail?.parent) permanentRedirect(await localHref(categoryPath(trail.parent.slug, category.slug)));
  }

  // Visitors never see an empty category, even from an old link. Template editors can still preview it.
  if (!category.templateCount && !canUserAddTemplates(await userPromise)) redirect(await localHref("/"));

  const subcategories = data.types;
  // Earlier links used ?type=diy-paper.
  if (!segment && typeof oldType === "string") {
    const match = subcategories.find((subcategory) => subcategory.slug === oldType);
    if (match) permanentRedirect(await localHref(categoryPath(slug, match.slug)));
  }
  if (segment) {
    const match = subcategories.find((subcategory) => categorySegment(slug, subcategory.slug) === segment);
    if (!match) {
      // The full slug also works: /categories/diy/diy-paper → /categories/diy/paper.
      const moved = await movedSubcategoryPath(slug, segment);
      if (moved) permanentRedirect(await localHref(moved));
      notFound();
    }
    // Nothing published in it right now, so show the whole category instead.
    if (!match.templateCount) redirect(await localHref(categoryPath(slug)));
  }

  const { categories: toColor } = await getColorOnline();
  const shown = subcategories.find((subcategory) => segment && categorySegment(slug, subcategory.slug) === segment) ?? category;
  return <CategoryDetailScreen
    key={category.id}
    category={category}
    types={subcategories.filter((subcategory) => subcategory.templateCount)}
    initialCategory={shown.slug}
    initialPage={await localized(getFirstPage(shown.slug))}
    colorOnline={Object.fromEntries([category, ...subcategories].flatMap(({ id }) => (toColor[id] ? [[id, toColor[id]]] : [])))}
    subscribed={subscribed}
    kids={kids}
  />;
}
