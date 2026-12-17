import { requireAdminApi } from "@/lib/admin/api-auth";
import { sendCheckoutNudges } from "@/lib/email/checkout-nudge";
import { runCustomAutomations } from "@/lib/email/custom-automations";
import { sendSubscriptionEmails } from "@/lib/email/subscription-emails";
import { sendDueTrialEmails } from "@/lib/email/trial-emails";
import { sendInstagramExpiryEmails } from "@/lib/instagram/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Sends the automatic emails that are due now, the same as the daily 9:00 job. Safe to press more than once:
 * each email is logged, so nobody gets the same reminder twice.
 */
export async function POST() {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  try {
    const [subscriptions, trials, instagram, custom, nudges] = await Promise.all([sendSubscriptionEmails(), sendDueTrialEmails(), sendInstagramExpiryEmails(), runCustomAutomations(), sendCheckoutNudges()]);
    const sent = (subscriptions.sent ?? 0) + (trials.sent ?? 0) + (instagram.sent ?? 0) + custom.sent + nudges.sent;
    const failed = (subscriptions.failed ?? 0) + custom.failed + nudges.failed;
    return Response.json({ ok: true, sent, failed });
  } catch (error) {
    console.error("Manual automatic-email run failed", error);
    return Response.json({ error: "Couldn't send the due emails. Try again in a minute." }, { status: 500 });
  }
}
