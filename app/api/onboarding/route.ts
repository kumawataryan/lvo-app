import { toUserRole } from "@/lib/onboarding/steps";
import { isValidAvatar } from "@/lib/avatars/config";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

type KidInput = { name?: unknown; birthYear?: unknown; avatar?: unknown; gender?: unknown };

const VALID_GENDERS = ["boy", "girl"];

export async function POST(request: Request) {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Please sign in again." }, { status: 401 });

  let body: { parentName?: unknown; role?: unknown; kids?: unknown; complete?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const parentName = typeof body.parentName === "string" ? body.parentName.trim() : "";
  const role = toUserRole(body.role);
  const rawKids = Array.isArray(body.kids) ? (body.kids as KidInput[]) : [];
  if (parentName.length > 60 || rawKids.length > 5) return Response.json({ error: "Please check your details." }, { status: 400 });

  const currentYear = new Date().getFullYear();
  const kids = rawKids.map((kid, index) => ({
    id: typeof (kid as KidInput & { id?: unknown }).id === "string" ? (kid as KidInput & { id: string }).id : undefined,
    name: typeof kid.name === "string" ? kid.name.trim() : "",
    birthYear: Number(kid.birthYear),
    avatar: isValidAvatar(kid.avatar) ? kid.avatar : "",
    gender: typeof kid.gender === "string" && VALID_GENDERS.includes(kid.gender) ? kid.gender : null,
    sortOrder: index + 1,
  }));
  if (kids.some((kid) => !kid.avatar)) return Response.json({ error: "Please choose an avatar for each child." }, { status: 400 });
  if (kids.some((kid) => !kid.name || kid.name.length > 40 || !Number.isInteger(kid.birthYear) || kid.birthYear < 1920 || kid.birthYear > currentYear)) {
    return Response.json({ error: "Each kid needs a name and valid birth year." }, { status: 400 });
  }

  const { error } = await supabase.rpc("complete_family_onboarding", {
    parent_name_input: parentName || null,
    kids_input: kids,
  });
  if (error) {
    console.error("Unable to complete onboarding", error);
    return Response.json({ error: "We couldn’t save your family. Please try again." }, { status: 500 });
  }

  // Saving the family also stamps setup as finished. Onboarding saves part-way through and asks for that stamp
  // to be left off (`complete: false`); it is set when the person leaves the last screen (/api/onboarding/complete).
  if (body.complete === false) {
    const { error: pendingError } = await supabase.from("user_profiles").update({ onboarding_completed_at: null }).eq("user_id", user.id);
    if (pendingError) console.error("Unable to keep onboarding open", pendingError);
  }

  if (role) {
    const { error: roleError } = await supabase.from("user_profiles").update({ role }).eq("user_id", user.id);
    if (roleError) console.error("Unable to save user role", roleError);
  }

  const { data: savedKids, error: reloadError } = await supabase
    .from("kids")
    .select("id, name, birth_year, avatar, gender")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: true });

  if (reloadError) {
    console.error("Unable to reload saved children", reloadError);
    return Response.json({ error: "Your details were saved, but couldn’t be reloaded." }, { status: 500 });
  }

  return Response.json({
    ok: true,
    kids: (savedKids ?? []).map((kid) => ({
      id: kid.id,
      name: kid.name,
      birthYear: String(kid.birth_year),
      avatar: kid.avatar,
      gender: kid.gender,
    })),
  });
}
