import { requireAdminApi } from "@/lib/admin/api-auth";
import { ensureInvoice, sendInvoice } from "@/lib/invoices/server";
import { invoiceNumber } from "@/lib/invoices/format";

const MESSAGES = {
  not_ready: "Invoices need one database update first (migration 202612170006).",
  not_found: "That payment wasn't found.",
  failed: "Couldn't issue the invoice. Try again.",
} as const;

/** Emails one payment's invoice to the customer, issuing it first if needed. Body: { source }. Sending again resends it. */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => null)) as { source?: unknown } | null;
  const result = await ensureInvoice(typeof body?.source === "string" ? body.source : "");
  if ("error" in result) return Response.json({ error: MESSAGES[result.error] }, { status: result.error === "not_found" ? 404 : 500 });
  if (!result.invoice.customer_email) return Response.json({ error: "This customer has no email address." }, { status: 400 });
  const sent = await sendInvoice(result.invoice);
  if (!sent) return Response.json({ error: "The email didn't go out. Try again." }, { status: 502 });
  return Response.json({ ok: true, number: invoiceNumber(result.invoice.number), to: result.invoice.customer_email });
}
