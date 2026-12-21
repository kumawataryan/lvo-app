import "server-only";

import type { User } from "@supabase/supabase-js";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type TeamRole = "admin" | "template_editor";
export const TEAM_ROLES: TeamRole[] = ["admin", "template_editor"];

export function isTeamRole(value: unknown): value is TeamRole {
  return value === "admin" || value === "template_editor";
}

/** The team role stored on the account (the same field the permission checks read), if any. */
export function teamRoleOf(user: Pick<User, "app_metadata">): TeamRole | null {
  const role = user.app_metadata?.role;
  if (isTeamRole(role)) return role;
  // Older accounts were given template access with a flag instead of a role.
  return user.app_metadata?.can_add_templates === true ? "template_editor" : null;
}

/**
 * A test account made by scripts/seed-test-users.mjs. Its likes, saves and downloads count on the pages people see,
 * but the admin dashboard leaves it out, and no email goes to it.
 */
export function isTestAccount(user: Pick<User, "app_metadata">) {
  return user.app_metadata?.seed === true;
}

/** Every account, a thousand at a time (the auth API's page limit). Test accounts are left out unless asked for. */
export async function listAllAuthUsers({ includeTest = false }: { includeTest?: boolean } = {}) {
  const supabase = createSupabaseServiceRoleClient();
  const users: User[] = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Unable to load users: ${error.message}`);
    users.push(...(includeTest ? data.users : data.users.filter((user) => !isTestAccount(user))));
    if (data.users.length < 1000) return users;
  }
}
