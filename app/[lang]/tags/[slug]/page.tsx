import { localized } from "@/lib/content/server";
import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { TagDetailScreen } from "./tag-detail-screen";
import { getSessionUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCachedTag, getCachedTagPage } from "@/lib/templates/cached";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 40;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tag = await localized(getCachedTag(slug)).catch(() => null);
  if (!tag) return {};
  const t = await getTranslations("pages");
  return pageMeta({ title: t("tagTitle", { name: tag.name }), description: t("tagDescription", { name: tag.name }), path: `/tags/${tag.slug}`, locale: await getLocale() });
}

export default async function TagPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = Math.max(Number.parseInt(query.page ?? "1", 10) || 1, 1);
  const tag = await localized(getCachedTag(slug)).catch(() => null);
  // A deleted tag, or one whose templates are all drafted or deleted, has nothing to show, so go back home.
  if (!tag) redirect(await localHref("/"));

  const [{ templates, total }, supabase] = await Promise.all([
    localized(getCachedTagPage(slug, (page - 1) * PAGE_SIZE, PAGE_SIZE)),
    createSupabaseAuthServerClient(),
  ]);
  if (!total) redirect(await localHref("/"));
  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  if (page > totalPages) redirect(await localHref(`/tags/${slug}?page=${totalPages}`));
  const user = await getSessionUser(supabase);
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;

  return <TagDetailScreen tag={tag} publishedTemplates={templates} subscribed={subscribed} page={page} total={total} pageSize={PAGE_SIZE} />;
}
