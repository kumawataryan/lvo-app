import { isTemplateAdmin } from "@/lib/auth/permissions";
import { isTeamRole, listAllAuthUsers } from "@/lib/admin/users";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

/**
 * Gives someone a team role, changes it, or takes it away. Body: { email, role } to add or change by email,
 * or { userId, role } where role null removes them from the team. Admins only.
 */
export async function POST(request: Request) {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!isTemplateAdmin(user)) return Response.json({ error: "Only admins can manage the team." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { email?: unknown; userId?: unknown; role?: unknown } | null;
  const role = body?.role ?? null;
  if (role !== null && !isTeamRole(role)) return Response.json({ error: "Pick a role: admin or template editor." }, { status: 400 });

  let targetId = typeof body?.userId === "string" ? body.userId : null;
  if (!targetId) {
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email.includes("@")) return Response.json({ error: "Enter the email they sign in with." }, { status: 400 });
    const match = (await listAllAuthUsers()).find((account) => account.email?.toLowerCase() === email);
    if (!match) return Response.json({ error: "No account uses that email. Ask them to sign up on Lovely first, then add them." }, { status: 404 });
    targetId = match.id;
  }

  // An admin can't lower their own access: that could leave the team with no admin at all.
  if (targetId === user.id && role !== "admin") return Response.json({ error: "You can't remove your own admin access. Ask another admin." }, { status: 400 });

  const supabase = createSupabaseServiceRoleClient();
  const { data: { user: target }, error: findError } = await supabase.auth.admin.getUserById(targetId);
  if (findError || !target) return Response.json({ error: "That account no longer exists." }, { status: 404 });

  const { error } = await supabase.auth.admin.updateUserById(targetId, {
    // Keeps the rest of app_metadata (sign-in provider etc.) and keeps the older template flag in step with the role.
    app_metadata: { ...target.app_metadata, role, can_add_templates: role !== null },
  });
  if (error) return Response.json({ error: `Could not update their access: ${error.message}` }, { status: 500 });

  return Response.json({ ok: true, userId: targetId, role });
}
