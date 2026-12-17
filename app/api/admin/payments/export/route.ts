import { requireAdminApi } from "@/lib/admin/api-auth";
import { gatewayName, planName } from "@/lib/admin/metrics";
import { filterPayments, KIND_LABELS, loadPayments } from "@/lib/admin/payments";

export const dynamic = "force-dynamic";

/** A cell that spreadsheets read as text: quoted, and never starting a formula (=, +, -, @). */
function cell(value: string | number) {
  const text = String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The payments shown on the Payments page, with the same filters, as a CSV file for the accountant. Admins only. */
export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const params = new URL(request.url).searchParams;
  const filters = { month: params.get("month") ?? "", gateway: params.get("gateway") ?? "", kind: params.get("kind") ?? "", q: params.get("q") ?? "" };
  const { payments } = await loadPayments();
  const rows = filterPayments(payments, filters);

  const header = ["Date", "Customer", "Plan", "Kind", "Gateway", "Payment id", "Amount", "Currency", "Source"];
  const lines = rows.map((row) => [
    row.paidAt.slice(0, 10),
    row.email ?? "",
    planName(row.planId),
    KIND_LABELS[row.kind],
    gatewayName(row.gateway),
    row.gatewayPaymentId ?? "",
    (row.amount / 100).toFixed(2),
    row.currency,
    row.source === "recorded" ? "Payment record" : "Plan record",
  ].map(cell).join(","));

  const name = `lovely-payments-${filters.month || "all-time"}.csv`;
  return new Response([header.map(cell).join(","), ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
