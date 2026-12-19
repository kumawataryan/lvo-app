// Shared by the invoice page, the invoice email and the admin: nothing here reads the database.

/** Who the invoices are from: as written on the Terms & Conditions page. */
export const SELLER = {
  name: "Lovely Vibes Only",
  owner: "Anchal Kharbanda",
  place: "Jaipur, Rajasthan, India",
  email: "hi@lovely.diy",
  site: "lovely.diy",
} as const;

export type InvoiceKind = "first" | "renewal" | "one_time";

export type Invoice = {
  id: string;
  number: number;
  source_key: string;
  user_id: string;
  purchase_id: string | null;
  customer_email: string | null;
  plan_id: "monthly" | "yearly" | "lifetime";
  billing_type: string;
  payment_kind: InvoiceKind;
  gateway: string;
  gateway_payment_id: string | null;
  amount: number;
  currency: string;
  paid_at: string;
  issued_at: string;
  sent_at: string | null;
};

/** "LV-00012". */
export function invoiceNumber(number: number) {
  return `LV-${String(number).padStart(5, "0")}`;
}

const formats = new Map<string, Intl.NumberFormat>();
/** The exact amount, with paise or cents when there are any: "₹129", "$4.99". */
export function invoiceMoney(amount: number, currency: string) {
  let format = formats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 2 });
    formats.set(currency, format);
  }
  return format.format(amount / 100);
}

export const invoiceDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The same date format in the visitor's language: "19 December 2026", "19 de diciembre de 2026". */
export function invoiceDateFor(locale: string) {
  return locale === "en" ? invoiceDate : new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

const PLAN_NAMES: Record<Invoice["plan_id"], string> = { monthly: "Monthly", yearly: "Yearly", lifetime: "Lifetime" };
const GATEWAY_NAMES: Record<string, string> = { razorpay: "Razorpay", paypal: "PayPal", stripe: "Stripe" };

export function gatewayLabel(gateway: string) {
  return GATEWAY_NAMES[gateway] ?? gateway;
}

/** The time a subscription invoice covers. Lifetime invoices cover no period: null. */
export function invoicePeriod(invoice: Pick<Invoice, "plan_id" | "paid_at">) {
  if (invoice.plan_id === "lifetime") return null;
  const start = new Date(invoice.paid_at);
  const end = new Date(start);
  if (invoice.plan_id === "monthly") end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCFullYear(end.getUTCFullYear() + 1);
  end.setUTCDate(end.getUTCDate() - 1);
  return { start, end };
}

/** The invoice's one line: what was bought, and the time it covers. In English: the pages translate it (see the "invoices" texts). */
export function invoiceLine(invoice: Pick<Invoice, "plan_id" | "payment_kind" | "paid_at">) {
  const title = `Lovely ${PLAN_NAMES[invoice.plan_id]} plan`;
  const period = invoicePeriod(invoice);
  if (!period) return { title, detail: "Lifetime access to every premium template" };
  const { start, end } = period;
  const kind = invoice.payment_kind === "renewal" ? "Renewal" : "Subscription";
  return { title, detail: `${kind}, ${invoiceDate.format(start)} to ${invoiceDate.format(end)}` };
}
