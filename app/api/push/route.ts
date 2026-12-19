import { apiTranslator } from "@/i18n/api";
import { getSessionUser } from "@/lib/auth/session";
import { isPushEndpoint, isPushKey as isKey } from "@/lib/push/validate";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { cleanSearchTerm } from "@/lib/search/term";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  if (!SEARCH_ALERTS_ENABLED) return Response.json({ error: t("searchAlertsOff") }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }; term?: unknown } | null;
  const { endpoint, keys } = body?.subscription ?? {};
  if (!isPushEndpoint(endpoint) || !isKey(keys?.p256dh, 65) || !isKey(keys?.auth, 16)) return Response.json({ error: t("invalidSubscription") }, { status: 400 });

  // Signing in isn't required. If they are signed in, deleting the account also deletes the alerts.
  const user = await getSessionUser(await createSupabaseAuthServerClient());
  const supabase = createSupabaseServiceRoleClient();
  const { error } = await supabase.from("push_subscriptions").upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user?.id ?? null }, { onConflict: "endpoint" });
  const term = cleanSearchTerm(body?.term);
  const alert = !error && term ? await supabase.rpc("save_search_alert", { p_endpoint: endpoint, p_term: term }) : null;
  if (error || alert?.error) {
    console.error("Unable to save push subscription", error ?? alert?.error);
    return Response.json({ error: t("notificationsOnFailed") }, { status: 500 });
  }
  return Response.json({ ok: true });
}

// The endpoint is a long secret known only to that browser, so holding it is proof enough to unsubscribe.
export async function DELETE(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!isPushEndpoint(body?.endpoint)) return Response.json({ error: t("invalidSubscription") }, { status: 400 });
  const { error } = await createSupabaseServiceRoleClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint);
  if (error) return Response.json({ error: t("notificationsOffFailed") }, { status: 500 });
  return Response.json({ ok: true });
}
