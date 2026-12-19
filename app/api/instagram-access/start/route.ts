import { apiTranslator } from "@/i18n/api";
import { normalizeInstagramUsername } from "@/lib/instagram/config";
import { isInstagramTableMissing, startInstagramRequest } from "@/lib/instagram/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Step 1 of unlocking with an Instagram subscription: save the username and hand back the code to DM.
export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("signInToContinue") }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { username?: unknown } | null;
  const username = normalizeInstagramUsername(body?.username);
  if (!username) return Response.json({ error: t("instagramInvalidUsername") }, { status: 400 });

  try {
    const result = await startInstagramRequest(user.id, username);
    if (!result.ok) return Response.json({ error: t(result.error) }, { status: result.status });
    return Response.json({ username: result.value.ig_username, code: result.value.code, status: result.value.status });
  } catch (error) {
    console.error("Instagram start failed", error);
    if (isInstagramTableMissing(error)) return Response.json({ error: t("instagramNotSetUp") }, { status: 503 });
    return Response.json({ error: t("somethingWrong") }, { status: 500 });
  }
}
