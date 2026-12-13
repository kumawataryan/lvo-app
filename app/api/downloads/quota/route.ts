import { hasActiveSubscription } from "@/lib/payments/repository";
import { freshQuota, getDownloadQuota } from "@/lib/downloads/quota";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

// How many free downloads the visitor has left today. Subscribers have their own limits, checked at each download: `quota` is null for them.
// With `?offer=1` it also carries what the plan screen needs: the visitor's region and their children.
export async function GET(request: Request) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user) return Response.json({ quota: freshQuota() }, { headers });
  if (await hasActiveSubscription(supabase, user.id).catch(() => false)) return Response.json({ quota: null }, { headers });
  const quota = await getDownloadQuota(user.id);
  if (!new URL(request.url).searchParams.has("offer")) return Response.json({ quota }, { headers });
  // Razorpay only charges in rupees, so it is offered in India (and in local development, where the header is missing).
  const country = request.headers.get("x-vercel-ip-country");
  const family = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  return Response.json({ quota, inIndia: !country || country === "IN", kids: (family?.kids ?? []).map(({ id, name, avatar }) => ({ id, name, avatar })) }, { headers });
}
