import { apiTranslator } from "@/i18n/api";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { claimTrial } from "@/lib/trials/server";

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: t("trialSignIn") }, { status: 401 });

  const result = await claimTrial(user.id);
  if (!result.ok) return Response.json({ error: t(result.error) }, { status: 400 });
  return Response.json({ ok: true, endsAt: result.endsAt });
}
