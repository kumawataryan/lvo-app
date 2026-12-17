import { requireAdminApi } from "@/lib/admin/api-auth";
import { cleanAutomation, saveWithoutMissingPush } from "@/lib/admin/automation-input";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

/** Saves changes to an automatic email. Body: the whole email, or just { enabled } to switch it on or off. */
export async function PATCH(request: Request, { params }: RouteContext<"/api/admin/emails/automations/custom/[id]">) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  let update: Record<string, unknown>;
  if (body && Object.keys(body).length === 1 && typeof body.enabled === "boolean") {
    update = { enabled: body.enabled };
  } else {
    const checked = cleanAutomation(body);
    if ("error" in checked) return Response.json({ error: checked.error }, { status: 400 });
    update = checked.row;
  }

  const saved = await saveWithoutMissingPush({ ...update, updated_at: new Date().toISOString() }, (row) =>
    createSupabaseServiceRoleClient().from("email_automations").update(row).eq("id", id).select("id"));
  if ("blocked" in saved) return Response.json({ error: saved.blocked }, { status: 409 });
  const { data, error } = saved.result;
  if (error) return Response.json({ error: "Couldn't save. Try again." }, { status: 500 });
  if (!data?.length) return Response.json({ error: "This automatic email no longer exists." }, { status: 404 });
  return Response.json({ ok: true });
}

/** Deletes an automatic email and its send record. */
export async function DELETE(_request: Request, { params }: RouteContext<"/api/admin/emails/automations/custom/[id]">) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const { error } = await createSupabaseServiceRoleClient().from("email_automations").delete().eq("id", id);
  if (error) return Response.json({ error: "Couldn't delete. Try again." }, { status: 500 });
  return Response.json({ ok: true });
}
