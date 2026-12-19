import { apiTranslator } from "@/i18n/api";
import { getInviteStatus } from "@/lib/invites/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// The signed-in person's invite code, and how many friends have joined with it.
export async function GET(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInAgain") }, { status: 401 });
  try {
    return Response.json(await getInviteStatus(user.id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Unable to load an invite", error);
    return Response.json({ error: t("inviteLinkFailed") }, { status: 500 });
  }
}
