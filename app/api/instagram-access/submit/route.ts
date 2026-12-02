import { isInstagramTableMissing, submitInstagramRequest, TABLE_MISSING_MESSAGE } from "@/lib/instagram/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// The user says they've DMed their code (or, for a renewal, that they're still subscribed). Puts them in the admin queue.
export async function POST() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Please sign in to continue." }, { status: 401 });

  try {
    const result = await submitInstagramRequest(user.id);
    if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ status: result.value.status, username: result.value.ig_username, code: result.value.code });
  } catch (error) {
    console.error("Instagram submit failed", error);
    if (isInstagramTableMissing(error)) return Response.json({ error: TABLE_MISSING_MESSAGE }, { status: 503 });
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
