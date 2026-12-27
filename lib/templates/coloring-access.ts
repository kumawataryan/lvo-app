import "server-only";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { getSessionUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

/** Whether this visitor has a plan, and whether they may color paid crafts. (Admins may, to check them.) Free ones are for everyone. */
export async function coloringAccess() {
  if (!isSupabaseConfigured()) return { subscribed: false, paid: false };
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  const subscribed = user ? await hasActiveSubscription(supabase, user.id).catch(() => false) : false;
  return { subscribed, paid: subscribed || isTemplateAdmin(user) };
}
