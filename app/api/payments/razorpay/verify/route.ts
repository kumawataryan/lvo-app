import { apiTranslator } from "@/i18n/api";
import { createHmac, timingSafeEqual } from "node:crypto";

import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { findPurchaseByRazorpayId, markPurchaseStatus } from "@/lib/payments/repository";

type VerifyBody = {
  razorpay_payment_id?: unknown;
  razorpay_order_id?: unknown;
  razorpay_subscription_id?: unknown;
  razorpay_signature?: unknown;
};

function verifySignature(payload: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const signatureBuffer = Buffer.from(signature, "hex");
  if (expectedBuffer.length !== signatureBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, signatureBuffer);
}

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) return Response.json({ error: t("paymentsNotConfigured") }, { status: 503 });

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: t("signInToContinue") }, { status: 401 });

  let body: VerifyBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t("invalidRequest") }, { status: 400 });
  }

  const paymentId = typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
  const orderId = typeof body.razorpay_order_id === "string" ? body.razorpay_order_id : "";
  const subscriptionId = typeof body.razorpay_subscription_id === "string" ? body.razorpay_subscription_id : "";
  const signature = typeof body.razorpay_signature === "string" ? body.razorpay_signature : "";

  if (!paymentId || !signature || (!orderId && !subscriptionId)) {
    return Response.json({ error: t("missingPaymentDetails") }, { status: 400 });
  }

  const payload = orderId ? `${orderId}|${paymentId}` : `${paymentId}|${subscriptionId}`;
  if (!verifySignature(payload, signature, keySecret)) {
    return Response.json({ error: t("paymentNotVerified") }, { status: 400 });
  }

  const purchase = await findPurchaseByRazorpayId(orderId ? "razorpay_order_id" : "razorpay_subscription_id", orderId || subscriptionId);
  if (!purchase || purchase.user_id !== user.id) {
    return Response.json({ error: t("purchaseNotFound") }, { status: 404 });
  }

  await markPurchaseStatus(purchase.id, {
    status: orderId ? "completed" : "active",
    razorpayPaymentId: paymentId,
  });

  // For Google Analytics' purchase event (sent from the browser, and only with analytics consent).
  const { data: paid } = await createSupabaseServiceRoleClient().from("purchases").select("amount, currency").eq("id", purchase.id).maybeSingle();
  const analytics = paid ? { transactionId: paymentId, plan: purchase.plan_id, value: paid.amount / 100, currency: paid.currency } : undefined;
  return Response.json({ ok: true, planId: purchase.plan_id, analytics });
}
