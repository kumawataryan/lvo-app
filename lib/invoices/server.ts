import "server-only";

import { isPaid, type PurchaseRow } from "@/lib/admin/metrics";
import { isFirstPayment } from "@/lib/admin/payments";
import { isEmailOn } from "@/lib/email/automation-switches";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";
import { gatewayLabel, invoiceDate, invoiceLine, invoiceMoney, invoiceNumber, type Invoice, type InvoiceKind } from "@/lib/invoices/format";
import { isMissingTable } from "@/lib/supabase/missing-column";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PURCHASE_COLUMNS = "id, user_id, plan_id, billing_type, gateway, status, amount, currency, current_period_end, cancel_at_period_end, created_at";

type SavedPayment = { id: string; purchase_id: string; user_id: string; gateway: string; gateway_payment_id: string; amount: number; currency: string; paid_at: string };

export type IssueResult = { invoice: Invoice } | { error: "not_ready" | "not_found" | "failed" };

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

/** "payment:<id>" (a payment the webhooks saved) or "plan:<id>" (a plan's first payment, from before they were saved). */
export function parseSourceKey(key: string) {
  const [kind, id] = key.split(":");
  if ((kind !== "payment" && kind !== "plan") || !id || !UUID.test(id)) return null;
  return { kind, id } as { kind: "payment" | "plan"; id: string };
}

/** What the invoice will say, read from the payment and its plan. Null if there is no such paid payment. */
async function snapshot(source: { kind: "payment" | "plan"; id: string }) {
  const supabase = createSupabaseServiceRoleClient();
  let payment: SavedPayment | null = null;
  let purchaseId = source.id;
  if (source.kind === "payment") {
    const { data } = await supabase.from("purchase_payments").select("id, purchase_id, user_id, gateway, gateway_payment_id, amount, currency, paid_at").eq("id", source.id).maybeSingle();
    if (!data) return null;
    payment = data as SavedPayment;
    purchaseId = payment.purchase_id;
  }
  const { data: purchaseData } = await supabase.from("purchases").select(PURCHASE_COLUMNS).eq("id", purchaseId).maybeSingle();
  const purchase = purchaseData as PurchaseRow | null;
  if (!purchase || !isPaid(purchase)) return null;

  let kind: InvoiceKind = purchase.billing_type === "one_time" ? "one_time" : "first";
  if (payment && kind === "first") {
    // A renewal, unless it is the plan's earliest saved payment and came when the plan started.
    const { data: earliest } = await supabase.from("purchase_payments").select("id, paid_at").eq("purchase_id", purchase.id).order("paid_at").limit(1).maybeSingle();
    if (earliest?.id !== payment.id || !isFirstPayment(purchase.created_at, payment.paid_at)) kind = "renewal";
  }
  const { data: account } = await supabase.auth.admin.getUserById(purchase.user_id);

  return {
    user_id: purchase.user_id,
    purchase_id: purchase.id,
    customer_email: account.user?.email ?? null,
    plan_id: purchase.plan_id,
    billing_type: purchase.billing_type,
    payment_kind: kind,
    gateway: payment?.gateway ?? purchase.gateway,
    gateway_payment_id: payment?.gateway_payment_id ?? null,
    amount: payment?.amount ?? purchase.amount,
    currency: (payment?.currency ?? purchase.currency).toUpperCase(),
    paid_at: payment?.paid_at ?? purchase.created_at,
  };
}

/** The invoice for one payment, issued (and numbered) the first time it is asked for. */
export async function ensureInvoice(sourceKey: string): Promise<IssueResult> {
  const source = parseSourceKey(sourceKey);
  if (!source) return { error: "not_found" };
  const supabase = createSupabaseServiceRoleClient();

  const existing = await supabase.from("invoices").select("*").eq("source_key", sourceKey).maybeSingle();
  if (existing.error) return { error: isMissingTable(existing.error) ? "not_ready" : "failed" };
  if (existing.data) return { invoice: existing.data as Invoice };

  const details = await snapshot(source);
  if (!details) return { error: "not_found" };
  const inserted = await supabase.from("invoices").insert({ source_key: sourceKey, ...details }).select("*").single();
  if (inserted.data) return { invoice: inserted.data as Invoice };
  // Issued at the same moment by another request: use that one.
  if (inserted.error?.code === "23505") {
    const again = await supabase.from("invoices").select("*").eq("source_key", sourceKey).maybeSingle();
    if (again.data) return { invoice: again.data as Invoice };
  }
  console.error("Unable to issue invoice", inserted.error?.message);
  return { error: "failed" };
}

export function invoiceUrl(invoice: Pick<Invoice, "id">) {
  return `${siteUrl()}/invoices/${invoice.id}`;
}

/** Emails the invoice to the customer (a link to it, with the main details) and notes when. */
export async function sendInvoice(invoice: Invoice) {
  if (!invoice.customer_email) return false;
  const number = invoiceNumber(invoice.number);
  const line = invoiceLine(invoice);
  const amount = invoiceMoney(invoice.amount, invoice.currency);
  const { html, text } = renderEmail({
    preheader: `Invoice ${number}: ${amount} for your ${line.title}.`,
    heading: "Thanks for your payment",
    greeting: "Hi there",
    paragraphs: [`Here's your invoice ${number} for your ${line.title}.`],
    list: [`Amount paid: ${amount}`, `Paid on: ${invoiceDate.format(new Date(invoice.paid_at))}`, `Paid with: ${gatewayLabel(invoice.gateway)}`, line.detail],
    cta: { label: "View invoice", href: invoiceUrl(invoice) },
    note: "You can see all your invoices any time on your profile, under Invoices.",
  });
  const ok = await sendBrevoEmail({ to: invoice.customer_email, subject: `Your Lovely invoice ${number}`, html, text });
  if (!ok) return false;
  await createSupabaseServiceRoleClient().from("invoices").update({ sent_at: new Date().toISOString() }).eq("id", invoice.id);
  return true;
}

/**
 * Issues and emails the invoice for a payment a webhook just saved, unless the automatic invoice email is switched
 * off. Never throws, and never sends the same invoice twice.
 */
export async function invoiceNewPayment(paymentId: string) {
  try {
    if (!(await isEmailOn("invoice"))) return;
    const result = await ensureInvoice(`payment:${paymentId}`);
    if ("invoice" in result && !result.invoice.sent_at) await sendInvoice(result.invoice);
  } catch (error) {
    console.error("Unable to send invoice", error);
  }
}

/**
 * Every invoice of one customer, newest first. Payments without an invoice yet get one now (oldest first, so the
 * numbers follow the dates). Null before the invoices migration runs.
 */
export async function invoicesForUser(userId: string): Promise<Invoice[] | null> {
  const supabase = createSupabaseServiceRoleClient();
  const [purchases, saved, issued] = await Promise.all([
    supabase.from("purchases").select(PURCHASE_COLUMNS).eq("user_id", userId),
    supabase.from("purchase_payments").select("id, purchase_id, paid_at").eq("user_id", userId).order("paid_at"),
    supabase.from("invoices").select("*").eq("user_id", userId),
  ]);
  if (issued.error) return isMissingTable(issued.error) ? null : [];

  const have = new Set(((issued.data ?? []) as Invoice[]).map((row) => row.source_key));
  const wanted: { key: string; at: string }[] = [];
  const savedRows = (saved.data ?? []) as { id: string; purchase_id: string; paid_at: string }[];
  for (const purchase of ((purchases.data ?? []) as PurchaseRow[]).filter(isPaid)) {
    const own = savedRows.filter((row) => row.purchase_id === purchase.id);
    if (!isFirstPayment(purchase.created_at, own[0]?.paid_at)) wanted.push({ key: `plan:${purchase.id}`, at: purchase.created_at });
    for (const row of own) wanted.push({ key: `payment:${row.id}`, at: row.paid_at });
  }
  const invoices = [...((issued.data ?? []) as Invoice[])];
  for (const item of wanted.filter((item) => !have.has(item.key)).sort((a, b) => a.at.localeCompare(b.at))) {
    const result = await ensureInvoice(item.key);
    if ("invoice" in result) invoices.push(result.invoice);
  }
  return invoices.sort((a, b) => b.paid_at.localeCompare(a.paid_at));
}

/** Invoices already issued, by what they are for, for the admin's payments list. Empty before the migration. */
export async function invoicesBySource() {
  const map = new Map<string, Pick<Invoice, "id" | "number" | "sent_at">>();
  const supabase = createSupabaseServiceRoleClient();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("invoices").select("id, number, sent_at, source_key").range(from, from + 999);
    if (error) return { map, ready: !isMissingTable(error) };
    for (const row of data ?? []) map.set(row.source_key, row);
    if (!data || data.length < 1000) return { map, ready: true };
  }
}

export async function getInvoice(id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await createSupabaseServiceRoleClient().from("invoices").select("*").eq("id", id).maybeSingle();
  return (data as Invoice | null) ?? null;
}
