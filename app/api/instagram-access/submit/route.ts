import { apiTranslator } from "@/i18n/api";
import { isInstagramTableMissing, submitInstagramRequest } from "@/lib/instagram/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// The user says they've DMed their code (or, for a renewal, that they're still subscribed). Puts them in the admin queue.
export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInToContinue") }, { status: 401 });

  try {
    const result = await submitInstagramRequest(user.id);
    if (!result.ok) return Response.json({ error: t(result.error) }, { status: result.status });
    return Response.json({ status: result.value.status, username: result.value.ig_username, code: result.value.code });
  } catch (error) {
    console.error("Instagram submit failed", error);
    if (isInstagramTableMissing(error)) return Response.json({ error: t("instagramNotSetUp") }, { status: 503 });
    return Response.json({ error: t("somethingWrong") }, { status: 500 });
  }
}
