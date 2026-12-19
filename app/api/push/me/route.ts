import { apiTranslator } from "@/i18n/api";
import { isPushEndpoint, isPushKey } from "@/lib/push/validate";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// A signed-in customer turns notifications on for this browser (plan reminders and news, sent with emails).
export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: t("signInAgain") }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } } | null;
  const { endpoint, keys } = body?.subscription ?? {};
  if (!isPushEndpoint(endpoint) || !isPushKey(keys?.p256dh, 65) || !isPushKey(keys?.auth, 16)) {
    return Response.json({ error: t("invalidSubscription") }, { status: 400 });
  }
  const { error } = await createSupabaseServiceRoleClient()
    .from("push_subscriptions")
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user.id }, { onConflict: "endpoint" });
  if (error) {
    console.error("Unable to save push subscription", error);
    return Response.json({ error: t("notificationsOnFailed") }, { status: 500 });
  }
  return Response.json({ ok: true });
}

// Turns notifications off for this browser. Holding the endpoint (a long secret only that browser knows) is proof enough.
export async function DELETE(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!isPushEndpoint(body?.endpoint)) return Response.json({ error: t("invalidSubscription") }, { status: 400 });
  const { error } = await createSupabaseServiceRoleClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint);
  if (error) return Response.json({ error: t("notificationsOffFailed") }, { status: 500 });
  return Response.json({ ok: true });
}
