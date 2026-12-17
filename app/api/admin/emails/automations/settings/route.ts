import { requireAdminApi } from "@/lib/admin/api-auth";
import { FLOW_GROUPS } from "@/lib/admin/automations";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const KEYS = new Set(FLOW_GROUPS.flatMap((group) => group.flows.map((flow) => flow.key)));

/** Turns a built-in automatic email on or off. Body: { key, enabled }. */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => null)) as { key?: unknown; enabled?: unknown } | null;
  if (typeof body?.key !== "string" || !KEYS.has(body.key) || typeof body.enabled !== "boolean") {
    return Response.json({ error: "Unknown email." }, { status: 400 });
  }
  const { error } = await createSupabaseServiceRoleClient()
    .from("email_automation_settings")
    .upsert({ key: body.key, enabled: body.enabled, updated_by: auth.user.id, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: "Couldn't save. The email settings table may not be set up yet (migration 202612170003)." }, { status: 500 });
  return Response.json({ ok: true });
}
