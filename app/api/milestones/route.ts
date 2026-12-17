import { recordMilestone, type Milestone } from "@/lib/analytics/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

const ALLOWED = new Set<Milestone>(["paywall_seen"]);

/** Notes, for the admin's funnel, that the signed-in person reached a step. Body: { milestone }. Always answers 204. */
export async function POST(request: Request) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const body = (await request.json().catch(() => null)) as { milestone?: unknown } | null;
  if (user && typeof body?.milestone === "string" && ALLOWED.has(body.milestone as Milestone)) await recordMilestone(user.id, body.milestone as Milestone);
  return new Response(null, { status: 204 });
}
