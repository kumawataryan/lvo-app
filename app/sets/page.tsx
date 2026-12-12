import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";

import { getSessionUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { getCachedSets } from "@/lib/sets/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { SetsScreen } from "./sets-screen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = pageMeta({ title: "Sets", description: "Craft templates that belong together, ready to print as a set.", path: "/sets" });

// Every published set on one page. Sets live here, apart from the feed of single crafts.
export default async function SetsPage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const subscribedPromise = (async () => {
    const supabase = await createSupabaseAuthServerClient();
    const user = await getSessionUser(supabase);
    return user ? hasActiveSubscription(supabase, user.id).catch(() => false) : false;
  })();
  const [sets, subscribed] = await Promise.all([getCachedSets(), subscribedPromise]);
  return <SetsScreen sets={sets} subscribed={subscribed} openSlug={open ?? null} />;
}
