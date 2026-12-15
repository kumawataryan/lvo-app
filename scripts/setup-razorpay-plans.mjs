// One-time setup: creates the Monthly and Yearly recurring Plans in Razorpay and prints their IDs.
// Rupee plans (India) go in RAZORPAY_PLAN_ID_MONTHLY / RAZORPAY_PLAN_ID_YEARLY; US dollar plans (everyone else,
// paying by international card) go in RAZORPAY_PLAN_ID_MONTHLY_USD / RAZORPAY_PLAN_ID_YEARLY_USD.
// Prices must match lib/payments/plans.ts.
//
// Usage:
//   node --env-file=.env scripts/setup-razorpay-plans.mjs        # rupee plans
//   node --env-file=.env scripts/setup-razorpay-plans.mjs usd    # US dollar plans
//
// Requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to already be set.
// Safe to re-run — Razorpay doesn't dedupe plans, so only run this once per amount/period combo
// you need; if you re-run it, you'll get new plan IDs and should update your .env accordingly.

const keyId = process.env.RAZORPAY_KEY_ID;
const keySecret = process.env.RAZORPAY_KEY_SECRET;

if (!keyId || !keySecret) {
  console.error("Missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET. Set them in .env first.");
  process.exit(1);
}

const usd = process.argv[2]?.toLowerCase() === "usd";
const currency = usd ? "USD" : "INR";
const suffix = usd ? "_USD" : "";
// Smallest unit: paise for INR, cents for USD.
const AMOUNTS = usd ? { monthly: 299, yearly: 2499 } : { monthly: 26900, yearly: 224900 };

const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

async function createPlan({ period, interval, amount, name }) {
  const response = await fetch("https://api.razorpay.com/v1/plans", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${auth}`,
    },
    body: JSON.stringify({
      period,
      interval,
      item: {
        name,
        amount,
        currency,
      },
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Failed to create plan "${name}": ${data.error?.description || response.statusText}`);
  }
  return data;
}

const monthly = await createPlan({ period: "monthly", interval: 1, amount: AMOUNTS.monthly, name: `Monthly subscription${usd ? " (USD)" : ""}` });
console.log(`RAZORPAY_PLAN_ID_MONTHLY${suffix}=${monthly.id}`);

const yearly = await createPlan({ period: "yearly", interval: 1, amount: AMOUNTS.yearly, name: `Yearly subscription${usd ? " (USD)" : ""}` });
console.log(`RAZORPAY_PLAN_ID_YEARLY${suffix}=${yearly.id}`);

console.log("\nAdd the two lines above to your .env file and to Vercel's environment variables.");
