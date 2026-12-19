import { localized } from "@/lib/content/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { getSessionUser } from "@/lib/auth/session";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCardsByIds } from "@/lib/templates/cached";
import { SavedScreen } from "./saved-screen";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("saved");
  return { title: t("metaTitle") };
}

// What a person kept, on one page: their collections, their liked crafts and the crafts they downloaded.
export default async function SavedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref("/login"));

  const [onboarding, { data: likes }, subscribed, { data: downloads }] = await Promise.all([
    getFamilyOnboarding(supabase, user.id).catch(() => null),
    supabase.from("template_likes").select("template_id").eq("user_id", user.id).order("created_at", { ascending: false }),
    hasActiveSubscription(supabase, user.id).catch(() => false),
    // Every craft they downloaded, newest first (they can read their own rows).
    supabase.from("template_downloads").select("template_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(300),
  ]);
  if (!onboarding?.completed) redirect(await localHref("/onboarding"));
  const downloadRows = (downloads ?? []) as Array<{ template_id: string; created_at: string }>;
  const publishedTemplates = await localized(getCardsByIds([...new Set([...(likes ?? []).map((like: { template_id: string }) => like.template_id), ...downloadRows.map((row) => row.template_id)])]));
  const templatesById = new Map(publishedTemplates.map((template) => [template.id, template]));
  const likedTemplates = (likes ?? []).flatMap((like: { template_id: string }) => {
    const template = templatesById.get(like.template_id);
    return template ? [template] : [];
  });

  // Crafts that were taken down since are left out.
  const downloadedTemplates = downloadRows.flatMap((row) => {
    const template = templatesById.get(row.template_id);
    return template ? [{ template, downloadedAt: row.created_at }] : [];
  });

  return <SavedScreen liked={likedTemplates} downloads={downloadedTemplates} subscribed={subscribed} initialTab={tab === "liked" || tab === "downloads" ? tab : "saved"} />;
}
