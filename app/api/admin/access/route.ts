import { GRANT_MONTHS, endGrantedAccess, findGrantedAccess, grantAccess, grantEnd, isGrantEnd, sendAccessGivenEmail } from "@/lib/access/granted";
import { requireAdminApi } from "@/lib/admin/api-auth";
import { listAllAuthUsers } from "@/lib/admin/users";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Body = { email?: unknown; userId?: unknown; months?: unknown; until?: unknown; extend?: unknown; note?: unknown; notify?: unknown };

/**
 * Gives someone full access by hand, or moves the day it ends. Body: who ({ email } or { userId }), how long
 * ({ months: 1 | 3 | 6 | 12 }, counted from today, or on top of what they have with { extend: true }; or { until:
 * "2027-03-31" }, through the end of that day), and optionally { note } and { notify: true } to email them. Admins only.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => null)) as Body | null;
  let userId = typeof body?.userId === "string" ? body.userId : null;
  let email: string | null = null;
  if (!userId) {
    const wanted = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!wanted.includes("@")) return Response.json({ error: "Enter the email they sign in with." }, { status: 400 });
    const match = (await listAllAuthUsers()).find((account) => account.email?.toLowerCase() === wanted);
    if (!match) return Response.json({ error: "No account uses that email. Ask them to sign up on Lovely first, then give them access." }, { status: 404 });
    userId = match.id;
    email = match.email ?? null;
  } else {
    const { data, error } = await createSupabaseServiceRoleClient().auth.admin.getUserById(userId);
    if (error || !data.user) return Response.json({ error: "That account no longer exists." }, { status: 404 });
    email = data.user.email ?? null;
  }

  const existing = await findGrantedAccess(userId);
  let until: Date;
  if (typeof body?.until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.until)) {
    until = new Date(`${body.until}T23:59:59.999Z`);
  } else {
    const months = Number(body?.months);
    if (!GRANT_MONTHS.some((option) => option === months)) return Response.json({ error: "Pick how long the access lasts." }, { status: 400 });
    until = grantEnd(months, body?.extend === true ? existing?.until ?? null : null);
  }
  if (!isGrantEnd(until)) return Response.json({ error: "Pick an end day in the future, at most ten years away." }, { status: 400 });

  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 300) || null : undefined;
  const access = await grantAccess({ userId, until, note, grantedBy: auth.user.id });
  // The email is a courtesy: the access stands whether or not it went out.
  const emailed = body?.notify === true ? await sendAccessGivenEmail(userId, access.until).catch((error) => { console.error("Access email failed", error); return false; }) : null;
  return Response.json({ ok: true, userId, email, until: access.until, emailed });
}

/** Takes given access away at once. Body: { userId }. A paid plan, trial or Instagram access is not touched. Admins only. */
export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
  if (typeof body?.userId !== "string") return Response.json({ error: "Say whose access to end." }, { status: 400 });
  await endGrantedAccess(body.userId);
  return Response.json({ ok: true });
}
