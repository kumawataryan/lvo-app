import { NextResponse, type NextRequest } from "next/server";

import { requireAdminApi } from "@/lib/admin/api-auth";
import { ensureInvoice } from "@/lib/invoices/server";

/**
 * Opens the invoice for one payment (?source=payment:<id> or plan:<id>), issuing it first if it has none yet. Issuing
 * only numbers it; nothing is emailed from here.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const result = await ensureInvoice(request.nextUrl.searchParams.get("source") ?? "");
  if ("invoice" in result) return NextResponse.redirect(new URL(`/invoices/${result.invoice.id}`, request.url));
  return NextResponse.redirect(new URL(`/admin/sales/payments?invoice=${result.error}`, request.url));
}
