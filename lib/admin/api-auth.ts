import "server-only";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

/** For admin API routes: the signed-in admin, or the response to send back instead. */
export async function requireAdminApi() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: Response.json({ error: "Please sign in again." }, { status: 401 }) } as const;
  if (!isTemplateAdmin(user)) return { error: Response.json({ error: "Only admins can do this." }, { status: 403 }) } as const;
  return { user } as const;
}
