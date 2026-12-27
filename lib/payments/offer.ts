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
export type BenefitIcon = "tag" | "unlimited" | "color" | "fresh" | "file" | "ruler" | "print" | "video";

export type Benefit = { icon: BenefitIcon; text: string };

/** What a plan gives, in full: on the plan screen. The price is the visitor's (₹269 in India, $2.99 elsewhere). */
export function planBenefits(monthlyPrice: string): Benefit[] {
  return [
    { icon: "tag", text: "Etsy & TPT: $2.50 for just one activity." },
    { icon: "unlimited", text: `Here: Unlimited crafts for 30 days at ${monthlyPrice}.` },
    { icon: "color", text: "Unlimited online coloring, no printer needed." },
    { icon: "fresh", text: "50+ new crafts every month, all included." },
    { icon: "file", text: "Pinterest: only pictures. Here: real files." },
    { icon: "ruler", text: "Every file is sized and tested by our designer." },
    { icon: "print", text: "Easy to download, print, and manage." },
    { icon: "video", text: "Easy video tutorial for every craft." },
  ];
}

/** The same points, short: in the top bar's Subscribe panel. */
export const PANEL_BENEFITS: Benefit[] = [
  { icon: "tag", text: "Etsy & TPT: $2.50 for just one activity" },
  { icon: "color", text: "Unlimited online coloring" },
  { icon: "fresh", text: "50+ new crafts every month" },
  { icon: "file", text: "Real files, not just images" },
  { icon: "ruler", text: "Tested in Illustrator, sized by our designer" },
  { icon: "print", text: "Easy to download, print, and manage" },
  { icon: "video", text: "Video tutorial for every craft" },
];

