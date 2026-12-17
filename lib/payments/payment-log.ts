import "server-only";

import { after } from "next/server";

import { invoiceNewPayment } from "@/lib/invoices/server";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type PaymentRecord = {
  purchase: { id: string; user_id: string };
  gateway: "razorpay" | "paypal";
  gatewayPaymentId: string;
  /** In the smallest unit (paise, cents). */
  amount: number;
  currency: string;
  paidAt?: string | null;
};

/**
 * Saves one payment (a first payment or a renewal) reported by a payment webhook. The same payment arriving twice
 * is saved once. Never throws: a webhook must still update the plan even if this fails (or the table isn't there yet).
 * A payment saved for the first time gets its invoice emailed, after the webhook has answered.
 */
export async function recordPayment(payment: PaymentRecord) {
  try {
    if (!payment.gatewayPaymentId || !Number.isFinite(payment.amount)) return;
    const { data, error } = await createSupabaseServiceRoleClient()
      .from("purchase_payments")
      .upsert(
        {
          purchase_id: payment.purchase.id,
          user_id: payment.purchase.user_id,
          gateway: payment.gateway,
          gateway_payment_id: payment.gatewayPaymentId,
          amount: Math.round(payment.amount),
          currency: payment.currency.toUpperCase(),
          paid_at: payment.paidAt ?? new Date().toISOString(),
        },
        { onConflict: "gateway,gateway_payment_id", ignoreDuplicates: true },
      )
      .select("id");
    if (error) console.error("Unable to record payment", error.message);
    // Only a payment saved just now comes back: one PayPal or Razorpay sends twice is skipped here.
    const saved = data?.[0]?.id as string | undefined;
    if (saved) after(() => invoiceNewPayment(saved));
  } catch (error) {
    console.error("Unable to record payment", error);
  }
}

/** PayPal sends amounts as text in whole units ("9.99"); everything else here uses the smallest unit (999). */
export function paypalAmountToMinor(total: string | undefined) {
  const value = Number(total);
  return Number.isFinite(value) ? Math.round(value * 100) : NaN;
}
