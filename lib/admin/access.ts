import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { canUserAddTemplates, isTemplateAdmin } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

/**
 * Who is looking at the admin dashboard. Admins see everything; template editors only the catalog (their own
 * templates and the categories). Anyone else is sent home. Cached so the layout and the page share one check.
 */
export const getAdminViewer = cache(async () => {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!canUserAddTemplates(user)) redirect("/");
  return { user, supabase, isAdmin: isTemplateAdmin(user) };
});

/** For pages only admins may open: template editors land on the templates list instead. */
export async function requireAdmin() {
  const viewer = await getAdminViewer();
  if (!viewer.isAdmin) redirect("/admin/templates");
  return viewer;
}
