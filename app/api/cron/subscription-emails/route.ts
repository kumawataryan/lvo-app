import { sendCheckoutNudges } from "@/lib/email/checkout-nudge";
import { runCustomAutomations } from "@/lib/email/custom-automations";
import { sendSubscriptionEmails } from "@/lib/email/subscription-emails";
import { sendDueTrialEmails } from "@/lib/email/trial-emails";
import { sendInstagramExpiryEmails } from "@/lib/instagram/server";
import { deleteOldSearches } from "@/lib/search/alerts";

export const dynamic = "force-dynamic";

// Runs daily (see vercel.json). Requires CRON_SECRET; add ?dryRun=1 to list what would be sent without sending.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
  try {
    const [subscriptions, trials, instagram, custom, checkoutNudges] = await Promise.all([
      sendSubscriptionEmails({ dryRun }),
      sendDueTrialEmails({ dryRun }),
      sendInstagramExpiryEmails({ dryRun }),
      // The team's own automatic emails from the admin dashboard; a failure there mustn't stop the others.
      runCustomAutomations({ dryRun }).catch((error) => {
        console.error("Custom automatic emails failed", error);
        return { sent: 0, failed: 0, due: 0, error: true };
      }),
      // "Finish signing up" for checkouts started but not paid; also kept apart so it can't stop the others.
      sendCheckoutNudges({ dryRun }).catch((error) => {
        console.error("Checkout nudges failed", error);
        return { sent: 0, failed: 0, due: 0, error: true };
      }),
    ]);
    if (!dryRun) await deleteOldSearches().catch((error) => console.error("Search cleanup failed", error));
    return Response.json({ subscriptions, trials, instagram, custom, checkoutNudges });
  } catch (error) {
    console.error("Subscription email job failed", error);
    return Response.json({ error: "Subscription email job failed." }, { status: 500 });
  }
}
