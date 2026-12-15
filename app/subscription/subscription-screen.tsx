"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { AuthShell } from "@/components/auth-shell";
import { PlanOffer } from "@/components/plan-offer";
import type { PlanId } from "@/lib/payments/plans";

type Kid = { id: string; name: string; avatar: string };

const noSubscribe = () => () => {};

/** What a payment page said on the way back here (?paypal=cancelled, ?stripe=error), as a message to show. */
function readReturnNotice() {
  const params = new URLSearchParams(window.location.search);
  const result = params.get(params.has("stripe") ? "stripe" : "paypal");
  if (result === "cancelled") return "Checkout was cancelled.";
  if (result === "pending") return "Thanks! PayPal is still activating your subscription. Refresh in a minute and you'll be all set.";
  if (result === "error") return "We couldn't confirm your payment. Contact support if you were charged.";
  return null;
}

/**
 * The plans on their own page, opened from the Subscribe button and from locked crafts. It is the same plan screen
 * onboarding shows (components/plan-offer), in the same frame as the sign-in pages.
 */
export function SubscriptionScreen({ initialPlan, inIndia = true, kids = [] }: { initialPlan?: PlanId; inIndia?: boolean; kids?: Kid[] } = {}) {
  const router = useRouter();
  const notice = useSyncExternalStore(noSubscribe, readReturnNotice, () => null);

  // Leaving without paying goes back to where they came from, or home when this page was opened directly.
  const leave = () => { if (window.history.length > 1) router.back(); else router.push("/"); };

  return (
    <AuthShell back={{ label: "Back", onClick: leave, phoneOnly: true }}>
      <PlanOffer
        kids={kids}
        inIndia={inIndia}
        initialPlan={initialPlan}
        notice={notice}
        onPaid={() => { router.push("/"); router.refresh(); }}
        // Signed-out people log in first, then come back here with the plan they picked.
        onSkip={leave}
        onSignedOut={(planId) => router.push(`/login?next=${encodeURIComponent(`/subscription?plan=${planId}`)}`)}
      />
    </AuthShell>
  );
}
