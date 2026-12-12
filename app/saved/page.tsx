import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth/session";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getCardsByIds } from "@/lib/templates/cached";
import { SavedScreen } from "./saved-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Saved and liked crafts" };

// What a person kept, on one page: their collections and their liked crafts, switched with a toggle.
export default async function SavedPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const [{ tab }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
  const user = await getSessionUser(supabase);
  if (!user) redirect("/login");

  const [onboarding, { data: likes }, subscribed] = await Promise.all([
    getFamilyOnboarding(supabase, user.id).catch(() => null),
    supabase.from("template_likes").select("template_id").eq("user_id", user.id).order("created_at", { ascending: false }),
    hasActiveSubscription(supabase, user.id).catch(() => false),
  ]);
  if (!onboarding?.completed) redirect("/onboarding");
  const publishedTemplates = await getCardsByIds((likes ?? []).map((like: { template_id: string }) => like.template_id));
  const templatesById = new Map(publishedTemplates.map((template) => [template.id, template]));
  const likedTemplates = (likes ?? []).flatMap((like: { template_id: string }) => {
    const template = templatesById.get(like.template_id);
    return template ? [template] : [];
  });

  return <SavedScreen liked={likedTemplates} subscribed={subscribed} initialTab={tab === "liked" ? "liked" : "saved"} />;
}
