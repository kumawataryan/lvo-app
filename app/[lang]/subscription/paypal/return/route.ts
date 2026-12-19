import { localizeHref, pathLocale } from "@/i18n/config";
import { NextResponse } from "next/server";

import { PURCHASE_COOKIE, type PurchaseEvent } from "@/lib/analytics/client";
import { paypalAmountToMinor, recordPayment } from "@/lib/payments/payment-log";
import { paypalFetch } from "@/lib/paypal/client";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { findPurchaseByPaypalId, markPurchaseStatus } from "@/lib/payments/repository";

const ACTIVATION_CHECKS = 4;
const ACTIVATION_WAIT_MS = 1500;

type Capture = { id?: string; amount?: { value?: string; currency_code?: string }; create_time?: string };

/** What Google Analytics' purchase event needs, from the plan as saved. */
async function purchaseEvent(purchaseId: string, transactionId: string): Promise<PurchaseEvent | null> {
  const { data } = await createSupabaseServiceRoleClient().from("purchases").select("plan_id, amount, currency").eq("id", purchaseId).maybeSingle();
  return data ? { transactionId, plan: data.plan_id, value: data.amount / 100, currency: data.currency } : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = pathLocale(url.pathname);
  const subscriptionId = url.searchParams.get("subscription_id");
  const orderId = url.searchParams.get("token");

  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.redirect(new URL(localizeHref("/login", locale), request.url));

  let paid: PurchaseEvent | null = null;
  try {
    if (subscriptionId) {
      const purchase = await findPurchaseByPaypalId("paypal_subscription_id", subscriptionId);
      if (purchase && purchase.user_id === user.id) {
        // Right after approval PayPal often still says APPROVED and turns it ACTIVE a few seconds later, so wait a little.
        let subscription = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}`);
        for (let attempt = 0; subscription.status === "APPROVED" && attempt < ACTIVATION_CHECKS; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, ACTIVATION_WAIT_MS));
          subscription = await paypalFetch(`/v1/billing/subscriptions/${subscriptionId}`);
        }
        if (subscription.status === "ACTIVE") {
          await markPurchaseStatus(purchase.id, {
            status: "active",
            currentPeriodEnd: subscription.billing_info?.next_billing_time ?? null,
          });
          paid = await purchaseEvent(purchase.id, subscriptionId);
        } else if (subscription.status === "APPROVED") {
          // Still activating: the BILLING.SUBSCRIPTION.ACTIVATED webhook finishes it.
          return Response.redirect(new URL(localizeHref("/subscription?paypal=pending", locale), request.url));
        }
      }
    } else if (orderId) {
      const purchase = await findPurchaseByPaypalId("paypal_order_id", orderId);
      if (purchase && purchase.user_id === user.id) {
        const capture = await paypalFetch(`/v2/checkout/orders/${orderId}/capture`, { method: "POST" });
        if (capture.status === "COMPLETED") {
          await markPurchaseStatus(purchase.id, { status: "completed" });
          // A one-time payment has no webhook here: save it now, which also emails its invoice.
          const captured = (capture.purchase_units?.[0]?.payments?.captures?.[0] ?? null) as Capture | null;
          if (captured?.id && captured.amount?.currency_code) {
            await recordPayment({
              purchase,
              gateway: "paypal",
              gatewayPaymentId: captured.id,
              amount: paypalAmountToMinor(captured.amount.value),
              currency: captured.amount.currency_code,
              paidAt: captured.create_time ?? null,
            });
          }
          paid = await purchaseEvent(purchase.id, captured?.id ?? orderId);
        }
      }
    }
  } catch (error) {
    console.error("Failed to finalize PayPal checkout", error);
    return Response.redirect(new URL(localizeHref("/subscription?paypal=error", locale), request.url));
  }

  const response = NextResponse.redirect(new URL(localizeHref("/", locale), request.url));
  // Picked up by the next page, which tells Google Analytics (only with analytics consent).
  if (paid) response.cookies.set(PURCHASE_COOKIE, JSON.stringify(paid), { path: "/", maxAge: 300, sameSite: "lax", httpOnly: false });
  return response;
}
