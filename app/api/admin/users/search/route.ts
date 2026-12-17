import { requireAdminApi } from "@/lib/admin/api-auth";
import { listAllAuthUsers } from "@/lib/admin/users";

export const dynamic = "force-dynamic";

/** Accounts whose email contains the text typed (at least 2 letters), for picking one person to email. Admins only. */
export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase();
  if (q.length < 2) return Response.json({ people: [] });
  const people = (await listAllAuthUsers())
    .filter((account) => account.email?.toLowerCase().includes(q))
    .sort((a, b) => Number(!a.email!.toLowerCase().startsWith(q)) - Number(!b.email!.toLowerCase().startsWith(q)) || a.email!.localeCompare(b.email!))
    .slice(0, 8)
    .map((account) => ({ id: account.id, email: account.email! }));
  return Response.json({ people });
}
