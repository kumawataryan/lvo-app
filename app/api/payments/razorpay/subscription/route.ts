import { apiTranslator } from "@/i18n/api";
import { createRazorpayClient, isRazorpayConfigured } from "@/lib/razorpay/client";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { createPendingPurchase } from "@/lib/payments/repository";
import { isIndiaRequest, isPlanId, razorpayCharge } from "@/lib/payments/plans";

// Razorpay plans have a fixed currency, so India uses the rupee plans and everyone else the US dollar ones.
const RAZORPAY_PLAN_ENV: Record<"INR" | "USD", Record<"monthly" | "yearly", string | undefined>> = {
  INR: { monthly: process.env.RAZORPAY_PLAN_ID_MONTHLY, yearly: process.env.RAZORPAY_PLAN_ID_YEARLY },
  USD: { monthly: process.env.RAZORPAY_PLAN_ID_MONTHLY_USD, yearly: process.env.RAZORPAY_PLAN_ID_YEARLY_USD },
};

// Total billing cycles Razorpay will run before the subscription needs re-authorization.
// Set high enough to behave as "until cancelled" in practice.
const TOTAL_COUNT: Record<"monthly" | "yearly", number> = {
  monthly: 120, // 10 years of monthly cycles
  yearly: 20, // 20 years of yearly cycles
};

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  if (!isRazorpayConfigured()) {
    return Response.json({ error: t("paymentsNotConfigured") }, { status: 503 });
  }

  let body: { planId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t("invalidRequest") }, { status: 400 });
  }

  const planId = body.planId;
  if (!isPlanId(planId) || planId === "lifetime") {
    return Response.json({ error: t("invalidPlan") }, { status: 400 });
  }

  const { amount, currency } = razorpayCharge(planId, isIndiaRequest(request));
  const razorpayPlanId = RAZORPAY_PLAN_ENV[currency][planId];
  if (!razorpayPlanId) {
    const error = currency === "USD" ? t("cardUnavailable") : "This plan is not set up yet. Run the Razorpay plan setup script first.";
    return Response.json({ error }, { status: 503 });
  }

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInToContinue") }, { status: 401 });

  try {
    const razorpay = createRazorpayClient();
    const subscription = await razorpay.subscriptions.create({
      plan_id: razorpayPlanId,
      customer_notify: 1,
      total_count: TOTAL_COUNT[planId],
      notes: { user_id: user.id, plan_id: planId },
    });

    await createPendingPurchase({
      userId: user.id,
      planId,
      billingType: "subscription",
      gateway: "razorpay",
      amount,
      currency,
      razorpaySubscriptionId: subscription.id,
    });

    return Response.json({
      subscriptionId: subscription.id,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Failed to create Razorpay subscription", error);
    return Response.json({ error: t("checkoutFailed") }, { status: 500 });
  }
}
