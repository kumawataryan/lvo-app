import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { TagDetailScreen } from "./tag-detail-screen";
import { getSessionUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCachedTag, getCachedTagPage } from "@/lib/templates/cached";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 40;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tag = await getCachedTag(slug).catch(() => null);
  return tag ? pageMeta({ title: `${tag.name} crafts`, description: `Craft templates tagged ${tag.name}.`, path: `/tags/${tag.slug}` }) : {};
}

export default async function TagPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const page = Math.max(Number.parseInt(query.page ?? "1", 10) || 1, 1);
  const tag = await getCachedTag(slug).catch(() => null);
  // A deleted tag, or one whose templates are all drafted or deleted, has nothing to show, so go back home.
  if (!tag) redirect("/");

  const [{ templates, total }, supabase] = await Promise.all([
    getCachedTagPage(slug, (page - 1) * PAGE_SIZE, PAGE_SIZE),
    createSupabaseAuthServerClient(),
  ]);
  if (!total) redirect("/");
  const totalPages = Math.max(Math.ceil(total / PAGE_SIZE), 1);
  if (page > totalPages) redirect(`/tags/${slug}?page=${totalPages}`);
  const user = await getSessionUser(supabase);
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;

  return <TagDetailScreen tag={tag} publishedTemplates={templates} subscribed={subscribed} page={page} total={total} pageSize={PAGE_SIZE} />;
}
