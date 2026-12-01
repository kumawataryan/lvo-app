import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { cleanSearchTerm } from "@/lib/search/term";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { term?: unknown; found?: unknown; endpoint?: unknown } | null;
  const term = cleanSearchTerm(body?.term);
  if (!term) return new Response(null, { status: 204 });
  const { error } = await createSupabaseServiceRoleClient().rpc("record_search", {
    p_term: term,
    p_found: body?.found === true,
    p_endpoint: SEARCH_ALERTS_ENABLED && typeof body?.endpoint === "string" ? body.endpoint.slice(0, 1000) : null,
  });
  if (error) console.error("Unable to record search", error.message);
  return new Response(null, { status: 204 });
}
