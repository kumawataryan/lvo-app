import { requireAdminApi } from "@/lib/admin/api-auth";
import { personFor } from "@/lib/admin/audiences";
import { listAllAuthUsers } from "@/lib/admin/users";

export const dynamic = "force-dynamic";

const MAX = 200;

/**
 * Turns a pasted list of emails into accounts for the email composer. Body: { emails: string[] }.
 * Returns the people found (with what matters before emailing them) and the emails with no account.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => null)) as { emails?: unknown } | null;
  const wanted = [...new Set((Array.isArray(body?.emails) ? body.emails : []).filter((value): value is string => typeof value === "string").map((value) => value.trim().toLowerCase()).filter(Boolean))];
  if (!wanted.length) return Response.json({ people: [], notFound: [] });
  if (wanted.length > MAX) return Response.json({ error: `Paste up to ${MAX} emails at a time.` }, { status: 400 });

  const byEmail = new Map((await listAllAuthUsers()).filter((account) => account.email).map((account) => [account.email!.toLowerCase(), account.id]));
  const found = wanted.filter((email) => byEmail.has(email));
  const people = (await Promise.all(found.map((email) => personFor(byEmail.get(email)!)))).filter((person) => person !== null);
  return Response.json({ people, notFound: wanted.filter((email) => !byEmail.has(email)) });
}
