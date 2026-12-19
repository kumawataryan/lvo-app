import "server-only";

import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { getSessionUser } from "@/lib/auth/session";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** The signed-in person's family for the Kids pages. Anyone who has not finished setup is sent to do that first. */
export async function loadFamily() {
  if (!isSupabaseConfigured()) redirect(await localHref("/"));
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref("/login?next=/kids"));
  const family = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  if (!family?.completed) redirect(await localHref("/onboarding"));
  return family;
}
