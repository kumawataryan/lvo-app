import "server-only";

import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { getSessionUser } from "@/lib/auth/session";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** The signed-in person's family for the Kids pages. An account with no profile yet simply has no children. */
export async function loadFamily() {
  if (!isSupabaseConfigured()) redirect(await localHref("/"));
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref("/login?next=/kids"));
  return getFamilyOnboarding(supabase, user.id);
}
