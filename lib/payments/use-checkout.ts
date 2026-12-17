"use client";

import { track, trackPurchase, type PurchaseEvent } from "@/lib/analytics/client";
import { useState } from "react";

import { loadRazorpayCheckout, type RazorpaySuccessResponse } from "@/lib/razorpay/checkout";
import { PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";

/**
 * Starts a payment for a plan, from any screen that offers plans (the subscription page, onboarding).
 * Razorpay opens its window over the current screen and calls `onPaid` once the payment is confirmed. PayPal
 * leaves for paypal.com and comes back through /subscription/paypal/return. `onSignedOut` runs when the person
 * has to sign in first.
 */
export function useCheckout({ onPaid, onSignedOut }: { onPaid: () => void; onSignedOut: (planId: PlanId, gateway: Gateway) => void }) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startRazorpay = async (planId: PlanId) => {
    await loadRazorpayCheckout();
    const plan = PLAN_DETAILS[planId];
    const endpoint = plan.billingType === "one_time" ? "/api/payments/razorpay/order" : "/api/payments/razorpay/subscription";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: plan.billingType === "subscription" ? JSON.stringify({ planId }) : undefined,
    });

    if (response.status === 401) {
      onSignedOut(planId, "razorpay");
      return;
    }

    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Unable to start checkout. Please try again.");
      setProcessing(false);
      return;
    }

    const handleSuccess = async (razorpayResponse: RazorpaySuccessResponse) => {
      try {
        const verifyResponse = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(razorpayResponse),
        });
        if (!verifyResponse.ok) {
          setError("We couldn't confirm your payment. Contact support if you were charged.");
          return;
        }
        const verified = (await verifyResponse.json().catch(() => null)) as { analytics?: PurchaseEvent } | null;
        if (verified?.analytics) trackPurchase(verified.analytics);
        onPaid();
      } finally {
        setProcessing(false);
      }
    };

    const razorpay = new window.Razorpay!({
      key: data.keyId,
      name: "Lovely.diy",
      description: `${plan.name} plan`,
      theme: { color: "#000000" },
      ...(plan.billingType === "one_time"
        ? { order_id: data.orderId, amount: data.amount, currency: data.currency }
        : { subscription_id: data.subscriptionId }),
      handler: handleSuccess,
      modal: { ondismiss: () => setProcessing(false) },
    });

    razorpay.on("payment.failed", (failure) => {
      setError(failure.error.description || "Payment failed. Please try again.");
      setProcessing(false);
    });

    razorpay.open();
  };

  const startPaypal = async (planId: PlanId) => {
    const plan = PLAN_DETAILS[planId];
    const endpoint = plan.billingType === "one_time" ? "/api/payments/paypal/order" : "/api/payments/paypal/subscription";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: plan.billingType === "subscription" ? JSON.stringify({ planId }) : undefined,
    });

    if (response.status === 401) {
      onSignedOut(planId, "paypal");
      return;
    }

    const data = await response.json();
    if (!response.ok || !data.approveUrl) {
      setError(data.error || "Unable to start checkout. Please try again.");
      setProcessing(false);
      return;
    }

    window.location.href = data.approveUrl;
  };

  const start = async (planId: PlanId, gateway: Gateway) => {
    setError(null);
    setProcessing(true);
    track("begin_checkout", { plan: planId, payment_method: gateway });
    try {
      if (gateway === "razorpay") await startRazorpay(planId);
      else if (gateway === "paypal") await startPaypal(planId);
      else setProcessing(false);
    } catch {
      setError("Unable to start checkout. Please try again.");
      setProcessing(false);
    }
  };

  return { processing, error, setError, start };
}
