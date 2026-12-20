import { requireAdminApi } from "@/lib/admin/api-auth";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Makes an account for someone. Body: { email, invite }. With invite, they get our invitation email (supabase/templates/
 * invite.html) and the account is theirs once they open its link. Without, the account is ready at once and no email
 * goes out: they sign in with Google using that address, or set a password with "Forgot password". Admins only.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => null)) as { email?: unknown; invite?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 254) return Response.json({ error: "Enter a full email address." }, { status: 400 });
  const invite = body?.invite === true;

  const admin = createSupabaseServiceRoleClient().auth.admin;
  const { data, error } = invite ? await admin.inviteUserByEmail(email) : await admin.createUser({ email, email_confirm: true });
  if (error || !data.user) {
    const taken = error?.code === "email_exists" || /already (been )?registered|already exists/i.test(error?.message ?? "");
    if (taken) return Response.json({ error: "An account already uses that email." }, { status: 409 });
    console.error("Unable to create user", error);
    return Response.json({ error: `Could not create the account: ${error?.message ?? "try again."}` }, { status: 500 });
  }
  return Response.json({ ok: true, userId: data.user.id, email, invited: invite });
}
