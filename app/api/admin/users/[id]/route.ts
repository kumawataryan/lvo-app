import { requireAdminApi } from "@/lib/admin/api-auth";
import { personFor } from "@/lib/admin/audiences";

export const dynamic = "force-dynamic";

/** One account's details for the email composer (name, plan, unsubscribed, notifications). Admins only. */
export async function GET(_request: Request, { params }: RouteContext<"/api/admin/users/[id]">) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const person = await personFor((await params).id);
  if (!person) return Response.json({ error: "That account no longer exists or has no email." }, { status: 404 });
  return Response.json({ person });
}
