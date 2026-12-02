import { isTemplateAdmin } from "@/lib/auth/permissions";
import { isPushEndpoint, isPushKey } from "@/lib/push/validate";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// Saves this device so the admin gets a push for new subscribers and Instagram requests.
export async function POST(request: Request) {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!isTemplateAdmin(user)) return Response.json({ error: "Only admins can do this." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { subscription?: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } } | null;
  const { endpoint, keys } = body?.subscription ?? {};
  if (!isPushEndpoint(endpoint) || !isPushKey(keys?.p256dh, 65) || !isPushKey(keys?.auth, 16)) {
    return Response.json({ error: "Invalid subscription." }, { status: 400 });
  }

  const { error } = await createSupabaseServiceRoleClient()
    .from("push_subscriptions")
    .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user.id }, { onConflict: "endpoint" });
  if (error) {
    console.error("Unable to save admin push subscription", error);
    return Response.json({ error: "Could not turn on notifications." }, { status: 500 });
  }
  return Response.json({ ok: true });
}

// Turns notifications off for this device. Only the admin's own devices can be removed here.
export async function DELETE(request: Request) {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!isPushEndpoint(body?.endpoint)) return Response.json({ error: "Invalid subscription." }, { status: 400 });
  const { error } = await createSupabaseServiceRoleClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", user.id);
  if (error) return Response.json({ error: "Could not turn off notifications." }, { status: 500 });
  return Response.json({ ok: true });
}
