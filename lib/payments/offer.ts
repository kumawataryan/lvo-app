import { PLAN_DETAILS, RAZORPAY_PLAN_DETAILS, type PlanId } from "@/lib/payments/plans";

/** A plan's price as a number, in rupees (India, Razorpay) or US dollars (everyone else, PayPal). */
const amountOf = (id: PlanId, inIndia: boolean) => (inIndia ? RAZORPAY_PLAN_DETAILS[id].amount / 100 : PLAN_DETAILS[id].usdAmount);

const money = (value: number, inIndia: boolean) =>
  inIndia
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value)
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 }).format(value);

/** What Yearly costs per month, e.g. ₹187 (₹2,249 / 12, rounded down) or $2.08. */
export function yearlyPerMonth(inIndia: boolean) {
  const perMonth = amountOf("yearly", inIndia) / 12;
  return money(inIndia ? Math.floor(perMonth) : Math.floor(perMonth * 100) / 100, inIndia);
}

/** How much Yearly saves against twelve months of Monthly, in whole percent, rounded down: 30. */
export function yearlySavingPercent(inIndia: boolean) {
  return Math.floor((1 - amountOf("yearly", inIndia) / (amountOf("monthly", inIndia) * 12)) * 100);
}

/** Which icon goes with a point (see components/benefit-icons.tsx). */
export type BenefitIcon = "tag" | "unlimited" | "fresh" | "no-search" | "print" | "video";

/** What a plan gives: on the plan screen and in the top bar's Subscribe panel. */
export function planBenefits(monthlyPrice: string): Array<{ icon: BenefitIcon; text: string }> {
  return [
    { icon: "tag", text: "Etsy & TPT: $2.50 for just one activity*" },
    { icon: "unlimited", text: `Here: unlimited crafts for 30 days at ${monthlyPrice}` },
    { icon: "fresh", text: "50+ new crafts monthly, all included" },
    { icon: "no-search", text: "Skip Pinterest's searching, resizing & quality issues" },
    { icon: "print", text: "Easy to download, print & manage" },
    { icon: "video", text: "Easy video tutorial for every craft, and each one is tested" },
  ];
}

/** Explains the asterisk on the first point. */
export const BENEFITS_FOOTNOTE = "*Typical price of a single printable activity on Etsy and Teachers Pay Teachers.";
