import { apiTranslator } from "@/i18n/api";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { getActivePurchase } from "@/lib/payments/repository";

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInToContinue") }, { status: 401 });

  const purchase = await getActivePurchase(supabase, user.id);
  if (!purchase || !purchase.cancel_at_period_end) {
    return Response.json({ error: t("noCancellationToUndo") }, { status: 404 });
  }
  return Response.json({ error: t("cannotReactivate") }, { status: 409 });
}
