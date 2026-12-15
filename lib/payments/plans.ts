export type PlanId = "monthly" | "yearly" | "lifetime";
/** Etsy remains here for historical purchase records, but is no longer offered at checkout. */
export type Gateway = "razorpay" | "paypal" | "stripe" | "etsy";

type PlanDetails = {
  id: PlanId;
  name: string;
  /** Price in whole dollars (e.g. 2.99, 24.99, 100). Used by PayPal and Stripe. */
  usdAmount: number;
  /** Formatted dollar price for display, e.g. "$2.99". */
  price: string;
  period: string;
  badge?: string;
  billingType: "subscription" | "one_time";
};

/** Base USD pricing, used by PayPal and Stripe. */
export const PLAN_DETAILS: Record<PlanId, PlanDetails> = {
  monthly: {
    id: "monthly",
    name: "Monthly",
    usdAmount: 2.99,
    price: "$2.99",
    period: "per month",
    billingType: "subscription",
  },
  yearly: {
    id: "yearly",
    name: "Yearly",
    usdAmount: 24.99,
    price: "$24.99",
    period: "per year",
    badge: "Save 30%",
    billingType: "subscription",
  },
  lifetime: {
    id: "lifetime",
    name: "Lifetime",
    usdAmount: 100,
    price: "$100",
    period: "one-time",
    billingType: "one_time",
  },
};

type RazorpayPlanDetails = {
  /** Amount in paise (smallest INR unit). */
  amount: number;
  /** Formatted rupee price for display, e.g. "₹269". */
  price: string;
  badge?: string;
};

/**
 * Razorpay pricing in India (INR, amount in paise). Outside India, Razorpay charges the USD prices in
 * PLAN_DETAILS instead (international cards are enabled on the account): see razorpayCharge.
 */
export const RAZORPAY_PLAN_DETAILS: Record<PlanId, RazorpayPlanDetails> = {
  monthly: { amount: 26900, price: "₹269" },
  yearly: { amount: 224900, price: "₹2,249", badge: "Save 30%" },
  lifetime: { amount: 829900, price: "₹8,299" },
};

export const PLAN_ORDER: PlanId[] = ["monthly", "yearly", "lifetime"];

export function isPlanId(value: unknown): value is PlanId {
  return value === "monthly" || value === "yearly" || value === "lifetime";
}

/** PayPal amount in cents (smallest USD unit) — the API wants the integer minor unit. */
export function amountInCents(planId: PlanId) {
  return Math.round(PLAN_DETAILS[planId].usdAmount * 100);
}

/** PayPal wants amounts as a decimal string, e.g. "1.50". */
export function paypalAmountString(planId: PlanId) {
  return PLAN_DETAILS[planId].usdAmount.toFixed(2);
}

export type GatewayInfo = {
  id: Gateway;
  label: string;
  /** Domain used to fetch a brand icon via Google's favicon service. */
  iconDomain: string;
};

export const GATEWAYS: GatewayInfo[] = [
  { id: "razorpay", label: "Razorpay", iconDomain: "razorpay.com" },
  { id: "paypal", label: "PayPal", iconDomain: "paypal.com" },
];

export function isGateway(value: unknown): value is Gateway {
  return value === "razorpay" || value === "paypal" || value === "stripe" || value === "etsy";
}

export function faviconUrl(domain: string, size = 64) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=${size}`;
}

/** True when the visitor is in India, from Vercel's country header. Unknown counts as India, as on the plan screens. */
export function isIndiaRequest(request: Request) {
  const country = request.headers.get("x-vercel-ip-country");
  return !country || country === "IN";
}

/** What Razorpay charges for a plan: rupees in India, US dollars (in cents) everywhere else. */
export function razorpayCharge(planId: PlanId, inIndia: boolean): { amount: number; currency: "INR" | "USD" } {
  return inIndia ? { amount: RAZORPAY_PLAN_DETAILS[planId].amount, currency: "INR" } : { amount: amountInCents(planId), currency: "USD" };
}
