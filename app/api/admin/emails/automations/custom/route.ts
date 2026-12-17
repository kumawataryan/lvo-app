import { requireAdminApi } from "@/lib/admin/api-auth";
import { cleanAutomation, saveWithoutMissingPush } from "@/lib/admin/automation-input";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

/** Creates an automatic email. It starts switched off unless the editor says otherwise. */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const checked = cleanAutomation(await request.json().catch(() => null));
  if ("error" in checked) return Response.json({ error: checked.error }, { status: 400 });
  const saved = await saveWithoutMissingPush({ ...checked.row, created_by: auth.user.id }, (row) =>
    createSupabaseServiceRoleClient().from("email_automations").insert(row).select("id").single());
  if ("blocked" in saved) return Response.json({ error: saved.blocked }, { status: 409 });
  const { data, error } = saved.result;
  if (error || !data) return Response.json({ error: "Couldn't save. The automatic emails table may not be set up yet (migration 202612170003)." }, { status: 500 });
  return Response.json({ ok: true, id: data.id });
}
