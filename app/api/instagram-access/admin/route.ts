import { isTemplateAdmin } from "@/lib/auth/permissions";
import { isRejectReason } from "@/lib/instagram/config";
import { approveInstagramSubscriptions, rejectInstagramSubscription } from "@/lib/instagram/server";
import { isUuid } from "@/lib/templates/category-validation";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// Admin actions: approve or extend one or many (+1 month each), or reject/revoke one with a reason the user is emailed.
const isId = (value: unknown): value is string => typeof value === "string" && isUuid(value);

export async function POST(request: Request) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (!isTemplateAdmin(user)) return Response.json({ error: "Only admins can do this." }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { action?: unknown; userIds?: unknown; userId?: unknown; reason?: unknown } | null;

  try {
    if (body?.action === "approve") {
      const userIds = Array.isArray(body.userIds) ? body.userIds.filter(isId) : [];
      if (!userIds.length || userIds.length > 500) return Response.json({ error: "Choose who to approve." }, { status: 400 });
      const updated = await approveInstagramSubscriptions(userIds, user.id);
      return Response.json({ updated });
    }
    if (body?.action === "reject") {
      if (!isId(body.userId)) return Response.json({ error: "Invalid request." }, { status: 400 });
      if (!isRejectReason(body.reason)) return Response.json({ error: "Choose a reason." }, { status: 400 });
      const ok = await rejectInstagramSubscription(body.userId, body.reason, user.id);
      return ok ? Response.json({ ok: true }) : Response.json({ error: "Request not found." }, { status: 404 });
    }
    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Instagram admin action failed", error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
