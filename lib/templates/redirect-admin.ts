import "server-only";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// Redirects are written by database triggers and the service role, so admin changes go through it after this check.
export async function requireRedirectAdmin() {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return { error: Response.json({ error: "Please sign in again." }, { status: 401 }) };
  if (!isTemplateAdmin(user)) return { error: Response.json({ error: "Only admins can manage redirects." }, { status: 403 }) };
  return { supabase: createSupabaseServiceRoleClient() };
}

export const MISSING_TABLE_MESSAGE = "Redirects aren't set up in the database yet. Apply the slug_redirects migration first.";

// PostgREST reports a table that doesn't exist yet as PGRST205 (or Postgres 42P01).
export function isMissingTable(error: { code?: string } | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}
